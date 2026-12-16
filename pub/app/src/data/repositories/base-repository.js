export class BaseRepository {
  constructor(client) {
    if (!client) throw new Error("A configured Supabase client is required.");
    this.client = client;
  }

  from(table) {
    return this.client.from(table);
  }
}
