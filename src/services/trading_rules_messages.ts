// src/services/trading_rules_messages.ts
import {
   JSON_KEY_CODE,
   JSON_KEY_DESCRIPTION,
   JSON_KEY_MESSAGE_TYPE,
   JSON_KEY_SUBMITTER,
   JSON_KEY_TR_AUCTION_END,
   JSON_KEY_TR_AUCTION_START,
   JSON_KEY_TR_AUCTION_TYPE,
   JSON_KEY_TR_BETTER_PRICE,
   JSON_KEY_TR_BETTER_QUANTITY,
   JSON_KEY_TR_CAN_MATCH,
   JSON_KEY_TR_CHECKPOINT,
   JSON_KEY_TR_DELETE_REDUNDANT_ORDERS,
   JSON_KEY_TR_DUMP_TABLES,
   JSON_KEY_TR_DURATION_DAY,
   JSON_KEY_TR_DURATION_GTC,
   JSON_KEY_TR_DURATION_IMMEDIATE,
   JSON_KEY_TR_DURATION_SESSION,
   JSON_KEY_TR_HIDDEN_QTY_PERCENT,
   JSON_KEY_TR_HOLDINGS,
   JSON_KEY_TR_LOAD_DB_ORDERS,
   JSON_KEY_TR_MAX_VALUE,
   JSON_KEY_TR_MIN_VALUE,
   JSON_KEY_TR_ORDER_AMEND,
   JSON_KEY_TR_ORDER_ENTRY,
   JSON_KEY_TR_ORDER_WITHDRAW,
   JSON_KEY_TR_OT_FOK,
   JSON_KEY_TR_OT_HIDDEN,
   JSON_KEY_TR_OT_LIMIT,
   JSON_KEY_TR_OT_MARKET,
   JSON_KEY_TR_OT_SESSION,
   JSON_KEY_TR_OT_TRIGGER,
   JSON_KEY_TR_POST_FUNCTION,
   JSON_KEY_TR_PRE_FUNCTION,
   JSON_KEY_TR_REF_PRICE_CHECK,
   JSON_KEY_TR_REF_PRICE_PERCENT,
   JSON_KEY_TR_SESSION_TYPE,
   JSON_KEY_TR_TRADING_ACCOUNT,
} from '../common/common';
import {
   MSGTYPE_TRADING_RULES_CREATE,
   MSGTYPE_TRADING_RULES_MODIFY,
} from '../common/msg_types';
import { sendTsMessage } from './ts_send';

export interface TradingRulePayload {
  code: string;
  description: string;

  orderEntry: string;
  orderModify: string;
  orderCancel: string;

  limit: string;
  market: string;
  hidden: string;
  fillOrKill: string;
  trigger: string;
  sessionOrderType: string;

  immediate: string;
  day: string;
  gtc: string;
  session: string;

  continuousMatching: string;

  loadDBOrders: string;
  deleteRedundantOrders: string;
  dumpTables: any;
  checkPoint: any;

  tradingAccount: string;
  holdingsCheck: any;

  referencePriceOption: any;
  referencePricePercent: string;

  maximumValue: string;
  minimumValue: string;
  hiddenQtyPercent: string;

  betterPrice: string;
  betterQuantity: string;

  preFunction: number;
  postFunction: number;

  auctionStart: string;
  auctionEnd: string;
  auctionType: any;

  sessionType: any;
}

function addIfNotEmpty(out: Record<string, any>, key: string, value: any) {
  if (value !== null && value !== undefined && value !== '') {
    out[key] = value;
  }
}

function addIfValidNumber(out: Record<string, any>, key: string, value: any) {
  if (value == null || value === '') return;
  const cleaned = String(value)
    .replace(/[,%\s]/g, '')
    .replace(/[^0-9.-]/g, '');
  const num = parseFloat(cleaned);
  if (!isNaN(num)) out[key] = num;
}

function tradingRuleKeys(
  p: TradingRulePayload,
  userId: string | number,
): Record<string, any> {
  const out: Record<string, any> = {};

  addIfNotEmpty(out, JSON_KEY_SUBMITTER, userId);
  addIfNotEmpty(out, JSON_KEY_CODE, p.code);
  addIfNotEmpty(out, JSON_KEY_DESCRIPTION, p.description);

  addIfNotEmpty(out, JSON_KEY_TR_ORDER_ENTRY, p.orderEntry);
  addIfNotEmpty(out, JSON_KEY_TR_ORDER_AMEND, p.orderModify);
  addIfNotEmpty(out, JSON_KEY_TR_ORDER_WITHDRAW, p.orderCancel);

  addIfNotEmpty(out, JSON_KEY_TR_OT_LIMIT, p.limit);
  addIfNotEmpty(out, JSON_KEY_TR_OT_MARKET, p.market);
  addIfNotEmpty(out, JSON_KEY_TR_OT_HIDDEN, p.hidden);
  addIfNotEmpty(out, JSON_KEY_TR_OT_FOK, p.fillOrKill);
  addIfNotEmpty(out, JSON_KEY_TR_OT_TRIGGER, p.trigger);
  addIfNotEmpty(out, JSON_KEY_TR_OT_SESSION, p.sessionOrderType);

  addIfNotEmpty(out, JSON_KEY_TR_DURATION_IMMEDIATE, p.immediate);
  addIfNotEmpty(out, JSON_KEY_TR_DURATION_DAY, p.day);
  addIfNotEmpty(out, JSON_KEY_TR_DURATION_GTC, p.gtc);
  addIfNotEmpty(out, JSON_KEY_TR_DURATION_SESSION, p.session);

  addIfNotEmpty(out, JSON_KEY_TR_CAN_MATCH, p.continuousMatching);
  addIfNotEmpty(out, JSON_KEY_TR_LOAD_DB_ORDERS, p.loadDBOrders);
  addIfNotEmpty(out, JSON_KEY_TR_DUMP_TABLES, p.dumpTables);
  addIfNotEmpty(out, JSON_KEY_TR_CHECKPOINT, p.checkPoint);

  addIfNotEmpty(out, JSON_KEY_TR_TRADING_ACCOUNT, p.tradingAccount);
  addIfNotEmpty(out, JSON_KEY_TR_HOLDINGS, p.holdingsCheck);

  addIfNotEmpty(out, JSON_KEY_TR_REF_PRICE_CHECK, p.referencePriceOption);
  addIfValidNumber(out, JSON_KEY_TR_REF_PRICE_PERCENT, p.referencePricePercent);

  addIfValidNumber(out, JSON_KEY_TR_MAX_VALUE, p.maximumValue);
  addIfValidNumber(out, JSON_KEY_TR_MIN_VALUE, p.minimumValue);
  addIfValidNumber(out, JSON_KEY_TR_HIDDEN_QTY_PERCENT, p.hiddenQtyPercent);

  addIfNotEmpty(out, JSON_KEY_TR_BETTER_PRICE, p.betterPrice);
  addIfNotEmpty(out, JSON_KEY_TR_BETTER_QUANTITY, p.betterQuantity);

  addIfNotEmpty(out, JSON_KEY_TR_PRE_FUNCTION, p.preFunction);
  addIfNotEmpty(out, JSON_KEY_TR_POST_FUNCTION, p.postFunction);

  addIfNotEmpty(out, JSON_KEY_TR_DELETE_REDUNDANT_ORDERS, p.deleteRedundantOrders);

  addIfNotEmpty(out, JSON_KEY_TR_AUCTION_START, p.auctionStart);
  addIfNotEmpty(out, JSON_KEY_TR_AUCTION_END, p.auctionEnd);
  addIfNotEmpty(out, JSON_KEY_TR_AUCTION_TYPE, p.auctionType);

  addIfNotEmpty(out, JSON_KEY_TR_SESSION_TYPE, p.sessionType);

  return out;
}

export function sendTradingRuleModify(
  payload: TradingRulePayload,
  userId: string | number,
): boolean {
  return sendTsMessage({
    [JSON_KEY_MESSAGE_TYPE]: MSGTYPE_TRADING_RULES_MODIFY,
    ...tradingRuleKeys(payload, userId),
  });
}

export function sendTradingRuleCreate(
  payload: TradingRulePayload,
  userId: string | number,
): boolean {
  return sendTsMessage({
    [JSON_KEY_MESSAGE_TYPE]: MSGTYPE_TRADING_RULES_CREATE,
    ...tradingRuleKeys(payload, userId),
  });
}