import { BaseRepository } from "./base-repository.js";

export class CompanyRepository extends BaseRepository {
  async getById(companyId) {
    return this.from("companies")
      .select("id, name, created_at")
      .eq("id", companyId)
      .maybeSingle();
  }
}
