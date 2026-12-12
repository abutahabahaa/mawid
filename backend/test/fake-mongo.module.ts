import { Global, Module } from '@nestjs/common';
import { getConnectionToken } from '@nestjs/mongoose';
import { randomBytes } from 'crypto';

type Doc = Record<string, any>;

function matches(doc: Doc, filter: Doc): boolean {
  return Object.entries(filter).every(([key, cond]) => {
    if (key === '$or') return (cond as Doc[]).some((f) => matches(doc, f));
    const value = key === '_id' ? String(doc._id) : doc[key];
    if (cond && typeof cond === 'object' && '$regex' in cond) {
      return new RegExp(cond.$regex, cond.$options).test(String(value ?? ''));
    }
    return key === '_id' ? value === String(cond) : value === cond;
  });
}

class FakeQuery<T> implements PromiseLike<T> {
  private sortSpec?: Doc; private skipN = 0; private limitN?: number;
  constructor(private readonly run: (q: FakeQuery<T>) => any) {}
  sort(s: Doc) { this.sortSpec = s; return this; }
  skip(n: number) { this.skipN = n; return this; }
  limit(n: number) { this.limitN = n; return this; }
  lean() { return this; }
  shape(rows: Doc[]) {
    let out = [...rows];
    if (this.sortSpec) {
      const [[k, dir]] = Object.entries(this.sortSpec);
      out.sort((a, b) => (a[k] > b[k] ? 1 : a[k] < b[k] ? -1 : 0) * (dir as number));
    }
    return out.slice(this.skipN, this.limitN !== undefined ? this.skipN + this.limitN : undefined);
  }
  then<R1, R2>(ok?: (v: T) => R1 | PromiseLike<R1>, err?: (e: any) => R2 | PromiseLike<R2>) {
    return Promise.resolve().then(() => this.run(this)).then(ok, err);
  }
}

export class FakeModel {
  docs: Doc[] = [];
  constructor(public readonly modelName: string, private readonly schema: any) {}

  private defaults(): Doc {
    const d: Doc = {};
    for (const [path, type] of Object.entries<any>(this.schema?.paths ?? {})) {
      const def = type?.options?.default;
      if (def !== undefined) d[path] = typeof def === 'function' ? def() : def;
    }
    return d;
  }
  private newDoc(data: Doc) {
    const now = new Date();
    return { ...this.defaults(), ...data, _id: randomBytes(12).toString('hex'), createdAt: now, updatedAt: now };
  }

  async create(data: Doc) { const d = this.newDoc(data); this.docs.push(d); return { ...d }; }
  find(filter: Doc = {}) { return new FakeQuery<Doc[]>((q) => q.shape(this.docs.filter((d) => matches(d, filter)))); }
  findOne(filter: Doc = {}) { return new FakeQuery<Doc | null>(() => this.docs.find((d) => matches(d, filter)) ?? null); }
  async countDocuments(filter: Doc = {}) { return this.docs.filter((d) => matches(d, filter)).length; }
  async distinct(field: string) { return [...new Set(this.docs.map((d) => d[field]))]; }
  async updateMany(filter: Doc, update: Doc) {
    const hit = this.docs.filter((d) => matches(d, filter));
    hit.forEach((d) => Object.assign(d, update.$set ?? update, { updatedAt: new Date() }));
    return { modifiedCount: hit.length };
  }
  findOneAndUpdate(filter: Doc, update: Doc, opts: Doc = {}) {
    return new FakeQuery<Doc | null>(() => {
      let doc = this.docs.find((d) => matches(d, filter));
      if (!doc) {
        if (!opts.upsert) return null;
        doc = this.newDoc({ ...filter, ...(update.$setOnInsert ?? {}) });
        this.docs.push(doc);
      }
      const { $set, $setOnInsert, ...plain } = update;
      Object.assign(doc, $set ?? {}, plain, { updatedAt: new Date() });
      return { ...doc };
    });
  }
}

export const fakeConnection = {
  readyState: 1,
  models: {} as Record<string, FakeModel>,
  model(name: string, schema: unknown) {
    return (this.models[name] ??= new FakeModel(name, schema));
  },
};

@Global()
@Module({
  providers: [{ provide: getConnectionToken(), useValue: fakeConnection }],
  exports: [getConnectionToken()],
})
export class FakeMongoModule {}
