// src/services/process_message.ts
import {
   ADD_ROW,
   ERROR_REPLY,
   FORCE_CHANGE_PASSWORD,
   GetFormattedTimestamp,
   JSON_KEY_MESSAGE,
   JSON_KEY_RESULTS_TYPE,
   JSON_KEY_TIME,
   RESULTS_TABLE,
   RESULTS_TYPE_REPLY_ERROR,
   ROLE_MARKET_CONTROLLER,
   ROLE_MARKET_CONTROLLER_PERFORMANCE,
   ROLE_MARKET_CONTROLLER_VIEWER,
   ROLE_MARKET_CONTROLLER_VIEWER_PERFORMANCE,
   ROLE_SUPER_CONTROLLER,
   ROLE_SUPER_CONTROLLER_PERFORMANCE,
   ROLE_TRADING_OPERATOR,
   SUCCESS_REPLY
} from '../common/common';
import { DispatchTableEvent } from '../common/events'; // RN event bus
import {
   MSG_TYPE_CHANGE_BACKUP,
   MSG_TYPE_CHANGE_COORDINATOR,
   MSG_TYPE_EXCHANGE_REPLY,
   MSG_TYPE_HOLDINGS_ADJUST_BALANCES,
   MSG_TYPE_HOLDINGS_CLEAR_TRADE,
   MSG_TYPE_HOLDINGS_SEARCH_REQUEST,
   MSG_TYPE_INDEX_MEMBERS_CREATE,
   MSG_TYPE_INDEX_MEMBERS_MODIFY,
   MSG_TYPE_INDEX_MEMBERS_REPLY,
   MSG_TYPE_INDEX_MEMBERS_STATUS,
   MSG_TYPE_INDICES_CREATE,
   MSG_TYPE_INDICES_MODIFY,
   MSG_TYPE_INDICES_REPLY,
   MSG_TYPE_INDICES_STATUS,
   MSG_TYPE_INSTRUMENT_CHANGE_STATUS,
   MSG_TYPE_INSTRUMENT_CREATE,
   MSG_TYPE_INSTRUMENT_MODIFY,
   MSG_TYPE_MARKET_REPLY,
   MSG_TYPE_ORDER_PAIR,
   MSG_TYPE_ORDER_PAIR_REPLACE,
   MSG_TYPE_ORDER_SEARCH_REQUEST,
   MSG_TYPE_SPECIFIC_ORDERS_REPLY,
   MSG_TYPE_SPECIFIC_TRADES_REPLY,
   MSG_TYPE_TOTP_CONFIRM,
   MSG_TYPE_TOTP_ENROLL,
   MSG_TYPE_TOTP_URI,
   MSG_TYPE_TRADE_SEARCH_REQUEST,
   MSG_TYPE_TRADING_EVENTS_MOVE_ALL,
   MSG_TYPE_USER_FORCE_LOGOFF,
   MSGTYPE_CHANGE_PASSWORD,
   MSGTYPE_EXCHANGE_CANCEL_ALL_ORDERS,
   MSGTYPE_EXCHANGE_CHANGE_STATUS,
   MSGTYPE_EXCHANGE_CREATE,
   MSGTYPE_EXCHANGE_MODIFY,
   MSGTYPE_FIRM_CHANGE_STATUS, MSGTYPE_FIRM_CREATE, MSGTYPE_FIRM_MODIFY,
   MSGTYPE_FORCE_LOGOFF,
   MSGTYPE_HEARTBEAT,
   MSGTYPE_HOLDINGS_CREATE,
   MSGTYPE_HOLDINGS_MODIFY,
   MSGTYPE_HOLDINGS_REPLY,
   MSGTYPE_INDICES_FULL_ACCESS_REPLY,
   MSGTYPE_INSTRUMENT_CANCEL_ALL_ORDERS,
   MSGTYPE_INSTRUMENT_REPLY,
   MSGTYPE_MARKET_CANCEL_ALL_ORDERS,
   MSGTYPE_MARKET_CHANGE_STATUS,
   MSGTYPE_MARKET_CREATE, MSGTYPE_MARKET_MODIFY,
   MSGTYPE_NOTIFICATIONS_REPLY,
   MSGTYPE_ORDER_AMEND, MSGTYPE_ORDER_CANCEL, MSGTYPE_ORDER_NEW,
   MSGTYPE_ORDERBOOK_REPLY,
   MSGTYPE_PARTICIPANT_CANCEL_ALL_ORDERS,
   MSGTYPE_PARTICIPANT_REPLY,
   MSGTYPE_PUBLIC_TRADES_REPLY,
   MSGTYPE_SET_NEW_TIME,
   MSGTYPE_TRADE_ENTRY,
   MSGTYPE_TRADING_ACCOUNT_CANCEL_ALL_ORDERS,
   MSGTYPE_TRADING_ACCOUNT_CHANGE_STATUS, MSGTYPE_TRADING_ACCOUNT_CREATE,
   MSGTYPE_TRADING_ACCOUNT_MODIFY,
   MSGTYPE_TRADING_ACCOUNT_REPLY,
   MSGTYPE_TRADING_EVENT_CREATE,
   MSGTYPE_TRADING_EVENT_MODIFY,
   MSGTYPE_TRADING_EVENT_REPLY,
   MSGTYPE_TRADING_EVENT_RUN,
   MSGTYPE_TRADING_EVENT_STATUS,
   MSGTYPE_TRADING_RULES_CREATE,
   MSGTYPE_TRADING_RULES_MODIFY,
   MSGTYPE_TRADING_RULES_REPLY,
   MSGTYPE_TS_LOGOFF,
   MSGTYPE_TS_LOGON,
   MSGTYPE_USER_CANCEL_ALL_ORDERS,
   MSGTYPE_USER_CHANGE_STATUS, MSGTYPE_USER_CREATE,
   MSGTYPE_USER_MODIFY,
   MSGTYPE_USER_PASSWORD,
   MSGTYPE_USER_REPLY,
   MSGTYPE_USERS_ORDERS_REPLY, MSGTYPE_USERS_TRADES_REPLY,
} from '../common/msg_types';
import { HandleExchangeReply, HandleIndexMembersReply, HandleIndicesReply, HandleInstrumentReply, HandleMarketReply, HandleOrderBookReply, HandlePublicTradesReply, HandleTradingEventReply, } from './datafeed_messages';
import { HandleHoldingsReply, HandleNotificationsReply, HandleParticipantReply, HandleTradingAccountReply, HandleTradingRulesReply, HandleUserReply, HandleUsersOrdersReply, HandleUsersTradesReply, } from './transaction_messages';

import { ERROR_TOTP_ALREADY_ENABLED, TranslateErrorMessage } from '@/common/error_codes';
import { Dispatch } from '@reduxjs/toolkit';
import { resetGlobals, setForcePasswordChange, setIsMarketController, setRoleId, setSeqNum, setTSConnected } from '..//redux/globalsSlice';
import { showResult } from '../redux/notificationSlice';
import { store } from '../redux/store';
import { closeTSConnection } from './ts_connection';

// --- TOTP reply pub/sub (replaces window.dispatchEvent) ---
type TotpListener = (detail: string) => void;

const totpListeners: Record<string, TotpListener[]> = {
  reply: [],
  error: [],
  confirmReply: [],
  confirmError: [],
};

export function onTotpEvent(kind: 'reply' | 'error' | 'confirmReply' | 'confirmError', fn: TotpListener): () => void {
  totpListeners[kind].push(fn);
  return () => {
    totpListeners[kind] = totpListeners[kind].filter((f) => f !== fn);
  };
}
function emitTotp(kind: 'reply' | 'error' | 'confirmReply' | 'confirmError', detail: string) {
  totpListeners[kind].forEach((f) => f(detail));
}

export interface ProcessCallbacks {
  onLogonSuccess: (seq: number, roleId: number, forceChangePassword: boolean) => void;
  onError: (message: string) => void;
  onLogoff: () => void;
}

const ShowError = (msg: string, _flag?: boolean) => {
//   if (__DEV__) console.warn('[CTS error]', msg);
  store.dispatch(showResult({
    type: 'error',
    message: msg,
    time: GetFormattedTimestamp(),
  }));
};

const ShowInfo = (msg: string, _colour?: string) => {
  if (__DEV__) console.log('[CTS info]', msg);
  store.dispatch(showResult({
    type: 'info',
    message: msg,
    time: GetFormattedTimestamp(),
  }));
};

const HandleSuccessResult = (msg: string, _flag?: boolean) => {
  if (__DEV__) console.log('[CTS]', msg);
  store.dispatch(showResult({
    type: 'success',
    message: msg,
    time: GetFormattedTimestamp(),
  }));
};
const loadPanelPositionsForUser = (_u: string, _layout: any) => ({ type: 'noop' });
const getDefaultLayout = () => ({});
// const clearUserSessionAndTables = () => {};

export function ProcessMessage(
  json_message: any,
  dispatch: Dispatch,
  onLogonResult: (outcome: 'success' | 'failed') => void,
  userId: string,
  isMarketController: boolean,
) {
   if (json_message === undefined || json_message === null) {
      console.log('undefined message');
      return;
   }

   const { cmd, m_type } = json_message;
   let result: any = null;

   // console.log('[ProcessMessage] m_type:', m_type, 'cmd:', cmd, 'userId:', userId, 'isMarketController:', isMarketController, ', msg: ', json_message);

   if (m_type) {
      switch (json_message.m_type) {
         // ---- Datafeed / transaction replies ----
         case MSG_TYPE_EXCHANGE_REPLY:
            HandleExchangeReply(cmd, json_message);
            break;
         case MSGTYPE_HOLDINGS_REPLY:
            HandleHoldingsReply(cmd, json_message);
            break;
         case MSGTYPE_INSTRUMENT_REPLY:
            HandleInstrumentReply(cmd, json_message);
            break;
         case MSG_TYPE_INDICES_REPLY:
            if (!isMarketController) {
               HandleIndicesReply(cmd, json_message);
            }
            break;
         case MSGTYPE_INDICES_FULL_ACCESS_REPLY:
            HandleIndicesReply(cmd, json_message);
            break;
         case MSG_TYPE_INDEX_MEMBERS_REPLY:
            HandleIndexMembersReply(cmd, json_message);
            break;
         case MSGTYPE_NOTIFICATIONS_REPLY:
            HandleNotificationsReply(cmd, json_message);
            break;
         case MSGTYPE_ORDERBOOK_REPLY:
            HandleOrderBookReply(cmd, json_message);
            break;
         case MSG_TYPE_MARKET_REPLY:
            HandleMarketReply(cmd, json_message);
            break;
         case MSGTYPE_PARTICIPANT_REPLY:
            HandleParticipantReply(cmd, json_message);
            break;
         case MSGTYPE_PUBLIC_TRADES_REPLY:
            HandlePublicTradesReply(cmd, json_message);
            break;
         case MSGTYPE_TRADING_EVENT_REPLY:
            HandleTradingEventReply(cmd, json_message);
            break;
         case MSGTYPE_USERS_ORDERS_REPLY:
         case MSG_TYPE_SPECIFIC_ORDERS_REPLY:
            HandleUsersOrdersReply(cmd, json_message);
            break;
         case MSGTYPE_USERS_TRADES_REPLY:
         case MSG_TYPE_SPECIFIC_TRADES_REPLY:
            HandleUsersTradesReply(cmd, json_message);
            break;
         case MSGTYPE_TRADING_ACCOUNT_REPLY:
            HandleTradingAccountReply(cmd, json_message);
            break;
         case MSGTYPE_TRADING_RULES_REPLY:
            HandleTradingRulesReply(cmd, json_message);
            break;
         case MSGTYPE_USER_REPLY:
            HandleUserReply(cmd, json_message, isMarketController, dispatch);
            break;
         case MSGTYPE_FORCE_LOGOFF:
            store.dispatch(showResult({
               type: 'error',
               message: 'Server has logged you out.',
               time: GetFormattedTimestamp(),
            }));
            closeTSConnection();
            break;

         case SUCCESS_REPLY:
            switch (json_message.orig_m_type) {
               case MSGTYPE_TS_LOGON: {
                  dispatch({ type: 'tables/resetTables' });
                  const [seqString, roleIdString, flag] = json_message.tx.split('|');
                  const sequenceNumber = Number(seqString);
                  const roleId = Number(roleIdString);

                  if (isNaN(sequenceNumber)) break;

                  if (!isNaN(roleId)) {
                  dispatch(setRoleId(roleId));
                  dispatch(setIsMarketController(
                     roleId === ROLE_SUPER_CONTROLLER ||
                     roleId === ROLE_TRADING_OPERATOR ||
                     roleId === ROLE_MARKET_CONTROLLER ||
                     roleId === ROLE_MARKET_CONTROLLER_VIEWER ||
                     roleId === ROLE_SUPER_CONTROLLER_PERFORMANCE ||
                     roleId === ROLE_MARKET_CONTROLLER_PERFORMANCE ||
                     roleId === ROLE_MARKET_CONTROLLER_VIEWER_PERFORMANCE
                  ));
                  }

                  // console.log('[ProcessMessage] logon success, flag =', flag, 'is FORCE_CHANGE?', flag === FORCE_CHANGE_PASSWORD);
                  // console.log('[ProcessMessage] dispatching setTSConnected(true)');
                  dispatch(setTSConnected(true));  
                  dispatch(loadPanelPositionsForUser(userId, getDefaultLayout()));
                  dispatch(setSeqNum(sequenceNumber));
                  // HandleSuccessResult(`Logon OK. Next seq: ${sequenceNumber}`);

                  if (flag === FORCE_CHANGE_PASSWORD) {
                     dispatch(setForcePasswordChange(true));
                  } else {
                     onLogonResult('success');
                  }
                  break;
               }

               case MSGTYPE_TS_LOGOFF:
                  closeTSConnection();
                  dispatch(resetGlobals());
                  dispatch({ type: 'tables/resetTables' });
                  break;

               case MSGTYPE_CHANGE_PASSWORD:
                  // console.log('Successful changed password');
                  HandleSuccessResult(`Successfully changed password`, true);
                  dispatch(setForcePasswordChange(false));
                  onLogonResult('success');
                  break;

               case MSGTYPE_EXCHANGE_CHANGE_STATUS:
                  HandleSuccessResult(`Successfully changed exchange status for: ${json_message.tx}`, true);
                  break;

               case MSGTYPE_EXCHANGE_CANCEL_ALL_ORDERS:
                  HandleSuccessResult(`Successfully cancelled all orders for exchange: ${json_message.tx}`, true);
                  break;
               
               case MSGTYPE_MARKET_CANCEL_ALL_ORDERS:
                  HandleSuccessResult(`Successfully cancelled all orders for market: ${json_message.tx}`, true);
                  break;
               
               case MSGTYPE_INSTRUMENT_CANCEL_ALL_ORDERS:
                  HandleSuccessResult(`Successfully cancelled all orders for instrument: ${json_message.tx}`, true);
                  break;
               
               case MSGTYPE_PARTICIPANT_CANCEL_ALL_ORDERS:
                  HandleSuccessResult(`Successfully cancelled all orders for firm: ${json_message.tx}`, true);
                  break;
               
               case MSGTYPE_USER_CANCEL_ALL_ORDERS:
                  HandleSuccessResult(`Successfully cancelled all orders for user: ${json_message.tx}`, true);
                  break;
               
               case MSGTYPE_TRADING_ACCOUNT_CANCEL_ALL_ORDERS:
                  HandleSuccessResult(`Successfully cancelled all orders for trading account: ${json_message.tx}`, true);
                  break;
               
               case MSGTYPE_EXCHANGE_CREATE:
                  HandleSuccessResult(`Successfully created exchange: ${json_message.tx}`, true);
                  break;
               
               case MSGTYPE_EXCHANGE_MODIFY:
                  HandleSuccessResult(`Successfully modified exchange: ${json_message.tx}`, true);
                  break;

               case MSGTYPE_FIRM_CHANGE_STATUS:
                  HandleSuccessResult(`Successfully changed firm status for: ${json_message.tx}`, true);
                  break;

               case MSGTYPE_FIRM_CREATE:
                  HandleSuccessResult(`Successfully created firm: ${json_message.tx}`, true);
                  break;
               
               case MSGTYPE_FIRM_MODIFY:
                  HandleSuccessResult(`Successfully modified firm: ${json_message.tx}`, true);
                  break;

               case MSGTYPE_HOLDINGS_CREATE:
                  HandleSuccessResult(`Successfully created holdings: ${json_message.tx}`, true);
                  break;
               
               case MSG_TYPE_HOLDINGS_CLEAR_TRADE:
                  HandleSuccessResult(`Successfully cleared trade: ${json_message.tx}`, true);
                  break;
               
               case MSG_TYPE_HOLDINGS_ADJUST_BALANCES:
                  HandleSuccessResult(`Successfully adjusted balances: ${json_message.tx}`, true);
                  break;
               
               case MSGTYPE_HOLDINGS_MODIFY:
                  HandleSuccessResult(`Successfully modified holdings: ${json_message.tx}`, true);
                  break;

               case MSG_TYPE_INSTRUMENT_CHANGE_STATUS:
                  HandleSuccessResult(`Successfully changed instrument status for: ${json_message.tx}`, true);
                  break;

               case MSG_TYPE_INSTRUMENT_CREATE:
                  HandleSuccessResult(`Successfully created instrument: ${json_message.tx}`, true);
                  break;
               
               case MSG_TYPE_INSTRUMENT_MODIFY:
                  HandleSuccessResult(`Successfully modified instrument: ${json_message.tx}`, true);
                  break;

               case MSGTYPE_MARKET_CHANGE_STATUS:
                  HandleSuccessResult(`Successfully changed market status for: ${json_message.tx}`, true);
                  break;

               case MSGTYPE_MARKET_CREATE:
                  HandleSuccessResult(`Successfully created market: ${json_message.tx}`, true);
                  break;
               
               case MSGTYPE_MARKET_MODIFY:
                  HandleSuccessResult(`Successfully modified market: ${json_message.tx}`, true);
                  break;

               case MSGTYPE_ORDER_AMEND:
                  HandleSuccessResult(`Successfully modified order: ${json_message.tx}`, true);
                  break;

               case MSGTYPE_ORDER_CANCEL:
                  HandleSuccessResult(`Successfully cancelled order: ${json_message.tx}`, true);
                  break;        

               case MSGTYPE_ORDER_NEW:
                  HandleSuccessResult(`Successfully submitted new order, order number: ${json_message.tx}`, true);
                  break;

               case MSGTYPE_SET_NEW_TIME:
                  HandleSuccessResult(`Successfully set new time: ${json_message.tx}`, true);
                  break;

               case MSGTYPE_TRADING_ACCOUNT_CHANGE_STATUS:
                  HandleSuccessResult(`Successfully changed trading account status for: ${json_message.tx}`, true);
                  break;

               case MSGTYPE_TRADING_ACCOUNT_CREATE:
                  HandleSuccessResult(`Successfully created trading account: ${json_message.tx}`, true);
                  break;
               
               case MSGTYPE_TRADING_ACCOUNT_MODIFY:
                  HandleSuccessResult(`Successfully modified trading account: ${json_message.tx}`, true);
                  break;

               case MSGTYPE_TRADE_ENTRY:
                  HandleSuccessResult(`Successfully create trade: ${json_message.tx}`, true);
                  break;

               case MSGTYPE_TRADING_EVENT_STATUS:
                  HandleSuccessResult(`Successfully changed trading event status for: ${json_message.tx}`, true);
                  break;

               case MSGTYPE_TRADING_EVENT_CREATE:
                  HandleSuccessResult(`Successfully created trading event: ${json_message.tx}`, true);
                  break;
               
               case MSGTYPE_TRADING_EVENT_MODIFY:
                  HandleSuccessResult(`Successfully modified trading event: ${json_message.tx}`, true);
                  break;
               
               case MSGTYPE_TRADING_EVENT_RUN:
                  HandleSuccessResult(`Successfully ran trading event: ${json_message.tx}`, true);
                  break;

               case MSGTYPE_TRADING_RULES_CREATE:
                  HandleSuccessResult(`Successfully created trading rules: ${json_message.tx}`, true);
                  break;
               
               case MSGTYPE_TRADING_RULES_MODIFY:
                  HandleSuccessResult(`Successfully modified trading rules: ${json_message.tx}`, true);
                  break;
               
               case MSGTYPE_USER_CHANGE_STATUS:
                  HandleSuccessResult(`Successfully changed user status for: ${json_message.tx}`, true);
                  break;

               case MSGTYPE_USER_CREATE:
                  HandleSuccessResult(`Successfully created user: ${json_message.tx}`, true);
                  break;

                  case MSGTYPE_USER_PASSWORD:
                  HandleSuccessResult(`Successfully changed user password for: ${json_message.tx}`, true);
                  break;

               case MSGTYPE_USER_MODIFY:
                  HandleSuccessResult(`Successfully modified user: ${json_message.tx}`, true);
                  break;

               case MSG_TYPE_INDICES_STATUS:
                  HandleSuccessResult(`Successfully changed index status for: ${json_message.tx}`, true);
                  break;

               case MSG_TYPE_INDICES_CREATE:
                  HandleSuccessResult(`Successfully created index: ${json_message.tx}`, true);
                  break;
               
               case MSG_TYPE_INDICES_MODIFY:
                  HandleSuccessResult(`Successfully modified index: ${json_message.tx}`, true);
                  break;

               case MSG_TYPE_INDEX_MEMBERS_STATUS:
                  HandleSuccessResult(`Successfully changed index member status for: ${json_message.tx}`, true);
                  break;

               case MSG_TYPE_INDEX_MEMBERS_CREATE:
                  HandleSuccessResult(`Successfully created index member: ${json_message.tx}`, true);
                  break;
               
               case MSG_TYPE_INDEX_MEMBERS_MODIFY:
                  HandleSuccessResult(`Successfully modified index member: ${json_message.tx}`, true);
                  break;

               case MSG_TYPE_TRADING_EVENTS_MOVE_ALL:
                  HandleSuccessResult(`Successfully moved active trading event times`, true);
                  break;

               case MSG_TYPE_ORDER_PAIR:
                  HandleSuccessResult(`Successfully entered order pair: ${json_message.tx}`, true);
                  break;
               
               case MSG_TYPE_ORDER_PAIR_REPLACE:
                  HandleSuccessResult(`Successfully entered order pair replace: ${json_message.tx}`, true);
                  break;
               
               case MSG_TYPE_CHANGE_COORDINATOR:
                  HandleSuccessResult(`Successfully set coordinator to: ${json_message.tx}`, true);
                  break;
               
               case MSG_TYPE_CHANGE_BACKUP:
                  HandleSuccessResult(`Successfully set backup to: ${json_message.tx}`, true);
                  break;
               
               case MSG_TYPE_USER_FORCE_LOGOFF:
                  HandleSuccessResult(`Successfully forced logoff for user: ${json_message.tx}`, true);
                  break;
               
               case MSG_TYPE_ORDER_SEARCH_REQUEST:
               case MSG_TYPE_TRADE_SEARCH_REQUEST:
               case MSG_TYPE_HOLDINGS_SEARCH_REQUEST:
                  // dont display success message as it is a request message
                  break;

               case MSG_TYPE_TOTP_ENROLL:
                  emitTotp('reply', json_message.tx);
                  break;

               case MSG_TYPE_TOTP_CONFIRM:
                  emitTotp('confirmReply', 'ok');
                  break;

               case MSG_TYPE_TOTP_URI:
                  emitTotp('reply', json_message.tx);
                  break;
                  
               // case MSG_TYPE_TOTP_ENROLL:
               //    // json_message.tx is the otpauth:// URI
               //    window.dispatchEvent(new CustomEvent("totp-enroll-reply", { detail: json_message.tx }));
               //    break;

               // case MSG_TYPE_TOTP_CONFIRM:
               //    window.dispatchEvent(new CustomEvent("totp-confirm-reply", { detail: "ok" }));
               //    break;
                  
               // case MSG_TYPE_TOTP_URI:
               //    window.dispatchEvent(new CustomEvent("totp-enroll-reply", { detail: json_message.tx }));
               //    // console.log("TOTP URI:", json_message.tx);
               //    break;

                  default:
                  console.log('Unknown success orig_m_type:', json_message.orig_m_type);
            }
      
            break;

         case MSGTYPE_HEARTBEAT:
         break;

         case ERROR_REPLY: {
            console.log('[ERROR_REPLY] ec=', json_message.ec, 'in=', json_message.in, 'msg=', json_message.message);
            const code = Number(json_message.ec);
            const translated = Number.isFinite(code)
               ? TranslateErrorMessage(code)
               : (json_message.message || json_message.tx || 'Server rejected the request');

            // Primary: toast (matches how success is shown, survives navigation)
            if (json_message.ec === ERROR_TOTP_ALREADY_ENABLED) {
               emitTotp('error', TranslateErrorMessage(Number(json_message.ec)));
               break;
            }

            dispatch(showResult({
               type: 'error',
               message: translated,
               time: GetFormattedTimestamp(),
            }));

            // Optional: still record it in the Results table if that screen exists on mobile
            result = {
               [JSON_KEY_TIME]: GetFormattedTimestamp(),
               [JSON_KEY_MESSAGE]: `Error, in sequence number: ${json_message.in}, error code: ${translated} (${code})`,
               [JSON_KEY_RESULTS_TYPE]: RESULTS_TYPE_REPLY_ERROR,
            };
            DispatchTableEvent(ADD_ROW, RESULTS_TABLE, result);

            break;
         }

         default:
         // console.log('Unknown m_type:', json_message.m_type);
      }
   } else {
      console.log('Missing m_type field');
   }
}