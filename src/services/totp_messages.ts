import { JSON_KEY_MESSAGE_TYPE, JSON_KEY_SUBMITTER, JSON_KEY_TOTP_CODE, JSON_KEY_USER } from '../common/common';
import { MSG_TYPE_TOTP_CONFIRM, MSG_TYPE_TOTP_ENROLL, MSG_TYPE_TOTP_URI } from '../common/msg_types';
import { sendTsMessage } from './ts_send';

export function sendTotpEnroll(userCode: string, submitter: string) {
  return sendTsMessage({ [JSON_KEY_MESSAGE_TYPE]: MSG_TYPE_TOTP_ENROLL, [JSON_KEY_USER]: userCode, [JSON_KEY_SUBMITTER]: submitter });
}
export function sendTotpConfirm(userCode: string, submitter: string, code: string) {
  return sendTsMessage({ [JSON_KEY_MESSAGE_TYPE]: MSG_TYPE_TOTP_CONFIRM, [JSON_KEY_USER]: userCode, [JSON_KEY_SUBMITTER]: submitter, [JSON_KEY_TOTP_CODE]: code });
}
export function sendTotpUri(userCode: string, submitter: string) {
  return sendTsMessage({ [JSON_KEY_MESSAGE_TYPE]: MSG_TYPE_TOTP_URI, [JSON_KEY_USER]: userCode, [JSON_KEY_SUBMITTER]: submitter });
}