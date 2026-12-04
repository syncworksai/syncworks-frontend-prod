// Presentation only. Never use these titles as permission or dispatch identifiers.
const TITLES = Object.freeze({
  CHIEF_OF_STAFF:"Chief of Staff", EXECUTIVE_ASSISTANT:"SyncInbox",
  MARKETING_MANAGER:"SyncMarketing", SOCIAL_MEDIA_MARKETING:"SyncMarketing", SALES_MANAGER:"SyncSales",
  CUSTOMER_SERVICE:"SyncSupport", PROPERTY_MANAGER:"SyncProperty",
  RESEARCH_ANALYST:"SyncResearch", TECHNOLOGY_RESEARCH:"SyncResearch",
  ACCOUNTING_FINANCE:"SyncFinance", FINANCE_MANAGER:"SyncFinance",
  BUSINESS_MANAGER:"SyncOperations", QUALITY_ASSURANCE:"SyncQuality",
  FREELANCE_OPERATIONS:"SyncFreelance", MARKET_ANALYST:"SyncMarkets",
  TRADING_STRATEGY:"SyncTrading", PERSONAL_TRAINER:"SYNCFIT"
});
export function employeeDisplayTitle(role, fallback="Employee") {
  const key=String(role||"").trim().toUpperCase();
  return Object.prototype.hasOwnProperty.call(TITLES,key)?TITLES[key]:fallback;
}
