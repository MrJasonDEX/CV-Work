import { BaseRepository } from "./base-repository.js";

export class VenueRepository extends BaseRepository {
  async listForCompany(companyId) {
    return this.from("venues")
      .select("id, name, status, created_at")
      .eq("company_id", companyId)
      .order("name");
  }
}
