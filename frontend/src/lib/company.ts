/**
 * Company profile types for UI. Live data: FastAPI `/api/v1/company*`.
 */

export type CompanyOfficer = {
  name?: string;
  nameEn?: string;
  title?: string;
  age?: number;
  born?: string;
  bio?: string;
  photo?: string;
};

export type CompanyProfile = {
  name?: string;
  companyName?: string;
  ticker?: string;
  logo?: string;
  website?: string;
  industry?: string;
  country?: string;
  currency?: string;
  exchange?: string;
  founded?: string;
  listed?: string;
  employees?: string;
  chairman?: string;
  manager?: string;
  secretary?: string;
  brief?: string;
};

export type CompanyData = {
  profile: CompanyProfile | null;
  officers: CompanyOfficer[];
  source: string | null;
  degraded: boolean;
};
