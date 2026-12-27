// Lets the contract run in a Barkpark that people use. Every test gets markets of its own, with a mark in front of their
// names; nothing else that is there is seen, and nothing else is touched.

const CHANGE = 'osChange';

export class Apart {
  constructor() {
    this.mark = `trial-${crypto.randomUUID().slice(0, 8)}-`;
    /** What was done here. A change's name is random already, so it needs no mark. */
    this.changes = new Set();
    /** Everything that was made here, under its name there. @type {Map<string, { type: string, id: string }>} */
    this.made = new Map();
  }

  is = (type, id) => (type === CHANGE ? this.changes.has(id) : id.startsWith(this.mark));
  there = (type, id) => (type === CHANGE ? id : this.mark + id);
  here = (type, id) => (type === CHANGE ? id : id.slice(this.mark.length));
  docHere = (doc) => ({ ...doc, _id: this.here(doc._type, doc._id) });

  out({ mutations }) {
    return {
      mutations: mutations.map(({ create, patch }) => {
        if (create?._type === CHANGE) this.changes.add(create._id);
        if (create) this.made.set(`${create._type} ${create._id}`, { type: create._type, id: this.there(create._type, create._id) });
        return create ? { create: { ...create, _id: this.there(create._type, create._id) } } : { patch: { ...patch, id: this.there(patch.type, patch.id) } };
      }),
    };
  }

  /** @param {typeof fetch} fetch @returns {typeof fetch} */
  through(fetch) {
    return async (address, options = {}) => {
      const [, door, type, id] = new URL(address).pathname.match(/\/data\/(\w+)\/\w+(?:\/(\w+))?(?:\/([^/]+))?$/) ?? [];
      if (door === 'mutate') return fetch(address, { ...options, body: JSON.stringify(this.out(JSON.parse(options.body))) });
      if (door === 'doc') return this.reply(await fetch(address.replace(`/${id}`, `/${this.there(type, id)}`), options), (body) => ({ ...body, result: this.docHere(body.result) }));
      const answer = await fetch(address, options);
      if (door === 'query') return this.reply(answer, ({ result, ...body }) => ({ ...body, result: { ...result, documents: result.documents.filter((doc) => this.is(doc._type, doc._id)).map(this.docHere) } }));
      if (door === 'listen' && answer.ok) return new Response(this.frames(answer.body), { status: answer.status });
      return answer;
    };
  }

  async reply(answer, turn) {
    return answer.ok ? Response.json(turn(await answer.json())) : answer;
  }

  frames(body) {
    let text = '';
    const each = (frame) => {
      const [, data] = frame.match(/^data: (.*)$/m) ?? [];
      if (!/^event: mutation$/m.test(frame)) return `${frame}\n\n`;
      const event = JSON.parse(data);
      if (!this.is(event.type, event.documentId)) return '';
      const ours = { ...event, documentId: this.here(event.type, event.documentId), result: event.result && this.docHere(event.result) };
      return `${frame.replace(data, () => JSON.stringify(ours))}\n\n`;
    };
    return body
      .pipeThrough(new TextDecoderStream())
      .pipeThrough(new TransformStream({
        transform(piece, out) {
          const frames = (text + piece).split('\n\n');
          text = frames.pop();
          for (const frame of frames) out.enqueue(each(frame));
        },
      }))
      .pipeThrough(new TextEncoderStream());
  }
}
