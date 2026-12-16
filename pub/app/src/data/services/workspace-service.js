import { CompanyRepository } from "../repositories/company-repository.js";
import { VenueRepository } from "../repositories/venue-repository.js";

export function createWorkspaceService(client) {
  const companies = new CompanyRepository(client);
  const venues = new VenueRepository(client);

  return Object.freeze({
    getCompany: id => companies.getById(id),
    listVenues: companyId => venues.listForCompany(companyId)
  });
}
