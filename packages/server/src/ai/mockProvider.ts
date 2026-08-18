import {
  structuredIntentSchema,
  type AIProvider,
  type DialogueRequest,
  type EngineExecution,
  type InterpretContext,
  type MemorySummarizeRequest,
  type StructuredIntent,
} from '@altrverse/engine';

/**
 * Deterministic development provider. Zero network, zero keys, fully testable.
 * Keyword rules extract structured intent; templates turn engine facts into
 * prose. An LLM-backed provider can replace it behind the same port.
 */
export class MockAIProvider implements AIProvider {
  async interpretAction(
    input: string,
    context: InterpretContext,
  ): Promise<{ intent: StructuredIntent }> {
    const intent = this.parse(input, context);
    if (!intent) return null;
    return { intent: structuredIntentSchema.parse(intent) };
  }

  async generateNarration(outcome: EngineExecution): Promise<string> {
    const action = outcome.intent.action;
    const f = outcome.facts as Record<string, unknown>;

    if (!outcome.ok) {
      return outcome.message;
    }

    switch (action) {
      case 'say': {
        const target = f.addressedTo as string | null;
        return target
          ? `${target} holds your gaze for a moment, then nods slowly. The words settle between you.`
          : 'Your voice carries through the room. A few heads turn; a few purses are gripped tighter.';
      }
      case 'go': {
        const to = f.to as string;
        const dir = f.direction as string;
        return `You follow the road ${dir}, boots heavy on the ground, until you stand at ${to}. The town has marked your moving.`;
      }
      case 'status':
      case 'look':
      case 'help':
      default:
        return outcome.message;
    }
  }

  async generateDialogue(request: DialogueRequest): Promise<string> {
    const intro = request.npc.title
      ? `${request.npc.title} looks you over.`
      : `${request.npc.name} looks you over.`;
    return `"That so?" ${intro} "${request.trigger === 'greeting' ? 'New around here, then.' : 'Mm.'}"`;
  }

  async summarizeMemory(request: MemorySummarizeRequest): Promise<string> {
    if (request.memories.length === 0) return 'Nothing notable.';
    const top = [...request.memories]
      .sort((a, b) => b.importance - a.importance)
      .slice(0, 3)
      .map((m) => m.text)
      .join(' ');
    const n = request.memories.length;
    return `This character has left ${n} impression${n === 1 ? '' : 's'}. You recall: ${top}`;
  }

  // ---- deterministic intent extraction -----------------------------------
  private parse(input: string, context: InterpretContext): StructuredIntent | null {
    const raw = input.trim();
    const low = raw.toLowerCase();

    // Movement: "go north", "go to the market", "head east", "walk south"
    const go = /^(?:go|walk|head|move|travel|step)\s+(?:to\s+)?(.+)$/i.exec(raw);
    if (go) {
      return { action: 'go', target: go[1].trim() };
    }
    if (/^(?:north|south|east|west|northeast|northwest|southeast|southwest)$/i.test(low)) {
      return { action: 'go', target: low };
    }

    // Look / inspect / examine
    const look = /^(?:look|l|inspect|examine|observe|survey)\b/.exec(low);
    if (look) {
      return { action: 'look' };
    }

    // Status / sheet / who am I
    if (/^(?:status|stats|sheet|who am i|whoami)\b/.test(low)) {
      return { action: 'status' };
    }

    // Help
    if (/^(?:help|commands|what can i do|how do i play)\b/.test(low)) {
      return { action: 'help' };
    }

    // Greet someone: "greet Bran", "hello Bran"
    const greet = /^(?:greet|hello|hi)\s+(.+)$/i.exec(raw);
    if (greet) {
      const target = greet[1].trim();
      return { action: 'say', target, text: `Hello, ${stripThe(target)}.` };
    }

    // "say <words> to <target>"
    const sayTo = /^say\s+(.+?)\s+to\s+(.+)$/i.exec(raw);
    if (sayTo) {
      return { action: 'say', target: stripThe(sayTo[2].trim()), text: sayTo[1].trim() };
    }
    // "say <words>"
    const say = /^say\s+(.+)$/i.exec(raw);
    if (say) {
      return { action: 'say', text: say[1].trim() };
    }

    // Ask / tell: "<verb> the merchant if he knows anything" or "<verb> merchant that ..."
    const askTell = /^(?:ask|tell|speak to|talk to)\s+(?:the\s+)?([a-z][a-z'-]*(?:\s+[a-z][a-z'-]*){0,2})\s*[,:]?\s*(.*)$/i.exec(
      raw,
    );
    if (askTell && askTell[1]) {
      const target = stripThe(askTell[1].trim()).replace(/,+$/, '').trim();
      const rest = askTell[2].trim();
      // Prefer the exact NPC occupants as target when the phrase names one.
      const known = this.matchKnown(context.knownNpcNames, askTell[1]);
      const resolvedTarget = known ?? target;
      return { action: 'say', target: resolvedTarget, text: rest.length ? rest : `Hello, ${resolvedTarget}.` };
    }

    // Bare greetings in the room
    if (/^(?:hello|hi|hey|good (?:morning|afternoon|evening)|greetings|anyone here)\b/i.test(low)) {
      return { action: 'say', text: raw };
    }

    // Fallback: look is the safe default when nothing is understood as a command.
    return null;
  }

  private matchKnown(knownNames: string[], phrase: string): string | null {
    const q = phrase.toLowerCase().replace(/^the\s+/, '').trim();
    return (
      knownNames.find((n) => n.toLowerCase() === q) ??
      knownNames.find((n) => q.includes(n.toLowerCase()) || n.toLowerCase().includes(q)) ??
      null
    );
  }
}

function stripThe(s: string): string {
  return s.replace(/^the\s+/i, '').trim();
}