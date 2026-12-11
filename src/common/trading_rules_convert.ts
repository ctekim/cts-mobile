// src/common/trading_rules_convert.ts

// ---------------------------------------------------------------------------
// Option lists
// Values are the RAW server codes stored in the TradingRulesTable rows
// (confirmed from a live row dump: hld:"F", rpc:"B", at:"O", st:"O",
//  cp:"N", dt:"N"). Labels are what the user sees.
// ---------------------------------------------------------------------------

export const holdingsOptions = [
  { value: 'N', label: 'None' },
  { value: 'F', label: 'Full Holdings Check' },
  { value: 'A', label: 'Approval Holdings Check' },
];

export const referencePriceOptions = [
  { value: 'N', label: 'None' },
  { value: 'B', label: 'Both' },
  { value: 'Y', label: 'One Side' },
];

export const auctionTypeOptions = [
  { value: 'N', label: 'None' },
  { value: 'O', label: 'Open' },
  { value: 'C', label: 'Close' },
  { value: 'L', label: 'Last' },
];

export const sessionTypeOptions = [
  { value: 'N', label: 'Not Set' },
  { value: 'P', label: 'Pre-Open' },
  { value: 'O', label: 'Open' },
  { value: 'C', label: 'Close' },
  { value: 'A', label: 'Auction' },
  { value: 'X', label: 'Other' },
];

export const checkPointOptions = [
  { value: 'N', label: 'None' },
  { value: 'A', label: 'All Servers' },
  { value: 'D', label: 'Designated Server' },
];

export const tableOptions = [
  { value: 'N', label: 'None' },
  { value: 'z', label: 'All' },
  { value: 'a', label: 'Auctions' },
  { value: 'c', label: 'Communications' },
  { value: 'e', label: 'Exchanges' },
  { value: 'h', label: 'Holdings' },
  { value: 'I', label: 'Indices' },
  { value: 'i', label: 'Instruments' },
  { value: 'm', label: 'Markets' },
  { value: 'o', label: 'Orders' },
  { value: 'p', label: 'Participants' },
  { value: 'P', label: 'Permissions' },
  { value: 'r', label: 'Roles' },
  { value: 's', label: 'System' },
  { value: 'A', label: 'Trading Accounts' },
  { value: 'v', label: 'Trading Events' },
  { value: 'R', label: 'Trading Rules' },
  { value: 't', label: 'Trades' },
  { value: 'u', label: 'Users' },
];

// ---------------------------------------------------------------------------
// Converters: row value -> picker value.
// Because the picker values ARE the raw codes, these are pass-throughs that
// just normalize casing / handle nulls.
// ---------------------------------------------------------------------------

function up(v: any, fallback: string): string {
  const s = v == null || v === '' ? fallback : String(v).toUpperCase();
  return s;
}

export function convertHoldingToId(v: any): string {
  return up(v, 'N');
}

export function convertRefCheckToId(v: any): string {
  return up(v, 'N');
}

export function convertAuctionTypeToId(v: any): string {
  return up(v, 'N');
}

export function convertSessionTypeToId(v: any): string {
  return up(v, 'N');
}

export function convertCheckPointToId(v: any): string {
  return up(v, 'N');
}

// Dump-table codes are case-sensitive ('I' vs 'i', 'P' vs 'p', 'A' vs 'a',
// 'R' vs 'r'), so do NOT uppercase this one.
export function convertTableName(v: any): string {
  if (v == null || v === '') return 'N';
  return String(v);
}

// ---------------------------------------------------------------------------
// Reverse converters (picker value -> server row value).
// Since the picker values are already the raw codes, these are identity.
// Kept so callers compile; you can use them if your submit path wants them.
// ---------------------------------------------------------------------------

export function convertIdToHolding(v: any): string      { return up(v, 'N'); }
export function convertIdToRefCheck(v: any): string     { return up(v, 'N'); }
export function convertIdToAuctionType(v: any): string  { return up(v, 'N'); }
export function convertIdToSessionType(v: any): string  { return up(v, 'N'); }
export function convertIdToCheckPoint(v: any): string   { return up(v, 'N'); }
export function convertIdToTableName(v: any): string    { return convertTableName(v); }