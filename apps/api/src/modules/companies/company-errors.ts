export class CompanyNotFoundError extends Error {
  constructor() {
    super('The company does not exist');
    this.name = 'CompanyNotFoundError';
  }
}

export class CompanyNameTakenError extends Error {
  constructor() {
    super('Another active company already uses that name');
    this.name = 'CompanyNameTakenError';
  }
}
