export function statementId(value){const text=typeof value==="number"||typeof value==="string"?String(value):"";return /^[1-9][0-9]*$/.test(text)?text:null;}
export function statementPath(tenantId){const id=statementId(tenantId);return id?`/tenant/statement/${id}`:null;}
export function statementMatches(data,tenantId){return statementId(data?.tenant?.id)===statementId(tenantId)&&Boolean(statementId(tenantId))&&Array.isArray(data.rows)&&Array.isArray(data.months)&&Array.isArray(data.reference_months)&&Boolean(data.totals);}
const csvCell=value=>{let text=String(value??"");if(/^[\s]*[=+\-@]/.test(text)&&!/^[-+]?\d+(?:\.\d+)?$/.test(text))text="'"+text;return '"'+text.replaceAll('"','""')+'"';};
export function statementCsv(data){
 const rows=[["Tenant statement",data.tenant.name,data.tenant.property_name,data.tenant.unit_label,data.management.name,data.statement_date],
 ["Summary","Amount"],...Object.entries(data.totals),
 [],["Reference month","Status","Contract rent","Tenant share","Housing share","Abated housing"],
 ...data.reference_months.map(r=>[r.month,r.label,r.rent,r.tenant,r.mha,r.abated]),
 [],["Month","Tenant net rent","Housing net rent","Tenant receipts","Housing receipts","Net late fees"],
 ...data.months.map(r=>[r.month,r.tenant_rent_net,r.housing_rent_net,r.tenant_receipts,r.housing_receipts,r.late_fee_net]),
 [],["Entry ID","Recorded date","Applied month","Type","Category","Payer","Label","Amount","Posted effect","Statement effect","Payment method","Tenant running","Housing running","Escrow running"],
 ...data.rows.map(r=>[r.id,r.date,r.applies_to_month,r.type,r.category,r.payer,r.label,r.amount,r.posted_effect,r.statement_effect,r.payment_method,r.tenant_running,r.housing_running,r.escrow_running])];
 return "\uFEFF"+rows.map(row=>row.map(csvCell).join(",")).join("\r\n");
}
