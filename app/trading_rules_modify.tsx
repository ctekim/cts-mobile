// app/trading_rules_modify.tsx
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import {
   Modal, Pressable, ScrollView, StyleSheet, Switch,
   Text, TextInput, TouchableOpacity, View,
} from 'react-native';
import { DarkTheme } from '../src/common/theme';
import { ConfirmDialog } from '../src/components/ConfirmDialog';
import { selectTSUserId } from '../src/redux/globalsSlice';
import { useAppSelector } from '../src/redux/hooks';
import {
   sendTradingRuleModify,
   TradingRulePayload,
} from '../src/services/trading_rules_messages';

const EMPTY_ARRAY: any[] = [];

// ---- Option lists: raw server codes ----
const HOLDINGS_OPTIONS = [
  { value: 'N', label: 'None' },
  { value: 'F', label: 'Full Holdings Check' },
  { value: 'A', label: 'Approval Holdings Check' },
];
const REF_PRICE_OPTIONS = [
  { value: 'N', label: 'None' },
  { value: 'B', label: 'Both' },
  { value: 'Y', label: 'One Side' },
];
const AUCTION_TYPE_OPTIONS = [
  { value: 'N', label: 'None' },
  { value: 'O', label: 'Open' },
  { value: 'C', label: 'Close' },
  { value: 'L', label: 'Last' },
];
const SESSION_TYPE_OPTIONS = [
  { value: 'N', label: 'Not Set' },
  { value: 'P', label: 'Pre-Open' },
  { value: 'O', label: 'Open' },
  { value: 'C', label: 'Close' },
  { value: 'A', label: 'Auction' },
  { value: 'X', label: 'Other' },
];
const CHECKPOINT_OPTIONS = [
  { value: 'N', label: 'None' },
  { value: 'A', label: 'All Servers' },
  { value: 'D', label: 'Designated Server' },
];
const DUMP_TABLE_OPTIONS = [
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

type YN = 'Y' | 'N';

function toYN(v: any): YN {
  if (v === true || v === 1 || v === '1' || v === 'Y' || v === 'Yes' || v === 'y') return 'Y';
  return 'N';
}
function toStr(v: any): string {
  return v == null ? '' : String(v);
}
function codeOr(v: any, fallback: string): string {
  return v == null || v === '' ? fallback : String(v);
}

// bit values (adjust only if your server differs)
const PF = {
  CLOSE_IS_LAST_AUCTION_PRICE: 1 << 0,
  CLOSE_IS_LTP:                1 << 1,
  CLOSE_IS_VWAP:               1 << 2,
  WITHDRAW_SESSION_ORDERS:     1 << 3,
  WITHDRAW_DAY_ORDERS:         1 << 4,
  REMOVE_OPEN_ORDERS:          1 << 5,
  EOD_CHECKS:                  1 << 6,
  CLEAN_UP:                    1 << 7,
  NEW_PERIOD_SETUP:            1 << 8,
  ROLL_DATE_FORWARD:           1 << 9,
  SET_OPEN_TO_CLOSE:           1 << 10,
  WITHDRAW_GTC_ORDERS:         1 << 11,
};

type PostFlags = {
  closeIsLastAuctionPrice: boolean;
  closeIsLtp: boolean;
  closeIsVwap: boolean;
  withdrawSessionOrders: boolean;
  withdrawDayOrders: boolean;
  withdraw_gtc_orders: boolean;
  removeOpenOrders: boolean;
  eodChecks: boolean;
  cleanUp: boolean;
  new_period_setup: boolean;
  roll_date: boolean;
  set_open_to_close: boolean;
};

function decodePostFlags(post: any): PostFlags {
  const p = typeof post === 'number' ? post : (parseInt(String(post ?? '0'), 10) || 0);
  return {
    closeIsLastAuctionPrice: (p & PF.CLOSE_IS_LAST_AUCTION_PRICE) !== 0,
    closeIsLtp:             (p & PF.CLOSE_IS_LTP) !== 0,
    closeIsVwap:            (p & PF.CLOSE_IS_VWAP) !== 0,
    withdrawSessionOrders:  (p & PF.WITHDRAW_SESSION_ORDERS) !== 0,
    withdrawDayOrders:      (p & PF.WITHDRAW_DAY_ORDERS) !== 0,
    withdraw_gtc_orders:    (p & PF.WITHDRAW_GTC_ORDERS) !== 0,
    removeOpenOrders:       (p & PF.REMOVE_OPEN_ORDERS) !== 0,
    eodChecks:              (p & PF.EOD_CHECKS) !== 0,
    cleanUp:                (p & PF.CLEAN_UP) !== 0,
    new_period_setup:       (p & PF.NEW_PERIOD_SETUP) !== 0,
    roll_date:              (p & PF.ROLL_DATE_FORWARD) !== 0,
    set_open_to_close:      (p & PF.SET_OPEN_TO_CLOSE) !== 0,
  };
}

const EXCLUSIVE_CLOSE: (keyof PostFlags)[] = [
  'closeIsLastAuctionPrice', 'closeIsLtp', 'closeIsVwap',
];

// ---------- Inline Select (no external Picker) ----------
function Select({
  label, value, options, onChange, placeholder,
}: {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  const [open, setOpen] = useState(false);
  const selected = options.find((o) => o.value === value);
  return (
    <View style={{ marginTop: 12 }}>
      <Text style={[styles.label, { color: DarkTheme.textMuted }]}>{label}</Text>
      <TouchableOpacity
        style={[styles.input, { justifyContent: 'center', borderColor: DarkTheme.cellBorder, backgroundColor: DarkTheme.surface }]}
        onPress={() => setOpen(true)}
      >
        <Text style={{ color: selected ? DarkTheme.text : DarkTheme.textMuted, fontSize: 16 }}>
          {selected ? selected.label : (placeholder ?? 'Select…')}
        </Text>
      </TouchableOpacity>
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable style={styles.backdrop} onPress={() => setOpen(false)}>
          <View style={[styles.sheet, { backgroundColor: DarkTheme.surface, borderColor: DarkTheme.cellBorder }]}>
            <Text style={[styles.sheetTitle, { color: DarkTheme.text }]}>{label}</Text>
            <ScrollView style={{ maxHeight: 360 }}>
              {options.map((o) => (
                <TouchableOpacity
                  key={o.value}
                  style={[styles.sheetRow, o.value === value && { backgroundColor: DarkTheme.surfacePressed }]}
                  onPress={() => { onChange(o.value); setOpen(false); }}
                >
                  <Text style={{ color: DarkTheme.text, fontSize: 16 }}>{o.label}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </Pressable>
      </Modal>
    </View>
  );
}

// ---------- Inline SwitchField (no external component) ----------
function SwitchRow({ label, value, onChange }: { label: string; value: YN; onChange: (v: YN) => void }) {
  return (
    <View style={styles.switchRow}>
      <Text style={{ color: DarkTheme.text, fontSize: 15, flex: 1 }}>{label}</Text>
      <Switch
        value={value === 'Y'}
        onValueChange={(v) => onChange(v ? 'Y' : 'N')}
        trackColor={{ false: DarkTheme.surfaceAlt, true: DarkTheme.accent }}
        thumbColor="#fff"
      />
    </View>
  );
}

// ---------- Screen ----------
export default function TradingRulesModifyScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ code?: string }>();
  const userId = useAppSelector(selectTSUserId);

  const rows = useAppSelector(
    (s: any) => s.tables.tables.TradingRulesTable ?? EMPTY_ARRAY,
  );
  const code = typeof params.code === 'string' ? params.code : '';

  const existing = useMemo(
    () => (rows as any[]).find((r) => String(r.code) === code),
    [rows, code],
  );

  const [description, setDescription] = useState('');
  const [orderEntry, setOrderEntry] = useState<YN>('N');
  const [orderModify, setOrderModify] = useState<YN>('N');
  const [orderCancel, setOrderCancel] = useState<YN>('N');
  const [limit, setLimit] = useState<YN>('N');
  const [market, setMarket] = useState<YN>('N');
  const [hidden, setHidden] = useState<YN>('N');
  const [fillOrKill, setFillOrKill] = useState<YN>('N');
  const [trigger, setTrigger] = useState<YN>('N');
  const [sessionOrderType, setSessionOrderType] = useState<YN>('N');
  const [immediate, setImmediate] = useState<YN>('N');
  const [day, setDay] = useState<YN>('N');
  const [gtc, setGtc] = useState<YN>('N');
  const [session, setSession] = useState<YN>('N');
  const [continuousMatching, setContinuousMatching] = useState<YN>('N');
  const [loadDBOrders, setLoadDBOrders] = useState<YN>('N');
  const [deleteRedundantOrders, setDeleteRedundantOrders] = useState<YN>('N');
  const [dumpTables, setDumpTables] = useState('N');
  const [checkPoint, setCheckPoint] = useState('N');
  const [tradingAccount, setTradingAccount] = useState<YN>('N');
  const [holdingsCheck, setHoldingsCheck] = useState('N');
  const [referencePriceOption, setReferencePriceOption] = useState('N');
  const [referencePricePercent, setReferencePricePercent] = useState('');
  const [maximumValue, setMaximumValue] = useState('');
  const [minimumValue, setMinimumValue] = useState('');
  const [hiddenQtyPercent, setHiddenQtyPercent] = useState('');
  const [betterPrice, setBetterPrice] = useState<YN>('N');
  const [betterQuantity, setBetterQuantity] = useState<YN>('N');
  const [postFlags, setPostFlags] = useState<PostFlags>(decodePostFlags(0));
  const [sessionType, setSessionType] = useState('N');
  const [auctionStart, setAuctionStart] = useState<YN>('N');
  const [auctionEnd, setAuctionEnd] = useState<YN>('N');
  const [auctionType, setAuctionType] = useState('N');

  const [validationError, setValidationError] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);

  useEffect(() => {
    if (!existing) return;

    setDescription(toStr(existing.descr));
    setOrderEntry(toYN(existing.oe));
    setOrderModify(toYN(existing.oa));
    setOrderCancel(toYN(existing.ow));
    setLimit(toYN(existing.otl));
    setMarket(toYN(existing.otm));
    setHidden(toYN(existing.oth));
    setFillOrKill(toYN(existing.otf));
    setTrigger(toYN(existing.ottr));
    setSessionOrderType(toYN(existing.ots));
    setImmediate(toYN(existing.di));
    setDay(toYN(existing.dd));
    setGtc(toYN(existing.dg));
    setSession(toYN(existing.ds));
    setContinuousMatching(toYN(existing.cm));
    setLoadDBOrders(toYN(existing.ldb));
    setDeleteRedundantOrders(toYN(existing.dro));
    setDumpTables(codeOr(existing.dt, 'N'));
    setCheckPoint(codeOr(existing.cp, 'N'));
    setTradingAccount(toYN(existing.ta));
    setHoldingsCheck(codeOr(existing.hld, 'N'));
    setReferencePriceOption(codeOr(existing.rpc, 'N'));
    setReferencePricePercent(toStr(existing.rpp));
    setMaximumValue(toStr(existing.maxv));
    setMinimumValue(toStr(existing.minv));
    setHiddenQtyPercent(toStr(existing.hqp));
    setBetterPrice(toYN(existing.bp));
    setBetterQuantity(toYN(existing.bq));
    setPostFlags(decodePostFlags(existing.post));
    setSessionType(codeOr(existing.st, 'N'));
    setAuctionStart(toYN(existing.as));
    setAuctionEnd(toYN(existing.ae));
    setAuctionType(codeOr(existing.at, 'N'));
  }, [existing]);

  useEffect(() => {
    if (hidden === 'N') setHiddenQtyPercent('');
  }, [hidden]);

  const togglePostFlag = (flag: keyof PostFlags) => {
    setPostFlags((prev) => {
      const updated = { ...prev };
      const newValue = !prev[flag];
      if (EXCLUSIVE_CLOSE.includes(flag)) {
        EXCLUSIVE_CLOSE.forEach((f) => { updated[f] = false; });
        updated[flag] = newValue;
      } else {
        updated[flag] = newValue;
      }
      return updated;
    });
  };

  const getPostFunctionValue = (): number => {
    let v = 0;
    if (postFlags.closeIsLastAuctionPrice) v |= PF.CLOSE_IS_LAST_AUCTION_PRICE;
    if (postFlags.closeIsLtp)             v |= PF.CLOSE_IS_LTP;
    if (postFlags.closeIsVwap)            v |= PF.CLOSE_IS_VWAP;
    if (postFlags.withdrawSessionOrders)  v |= PF.WITHDRAW_SESSION_ORDERS;
    if (postFlags.withdrawDayOrders)      v |= PF.WITHDRAW_DAY_ORDERS;
    if (postFlags.withdraw_gtc_orders)    v |= PF.WITHDRAW_GTC_ORDERS;
    if (postFlags.removeOpenOrders)       v |= PF.REMOVE_OPEN_ORDERS;
    if (postFlags.eodChecks)              v |= PF.EOD_CHECKS;
    if (postFlags.cleanUp)                v |= PF.CLEAN_UP;
    if (postFlags.new_period_setup)       v |= PF.NEW_PERIOD_SETUP;
    if (postFlags.roll_date)              v |= PF.ROLL_DATE_FORWARD;
    if (postFlags.set_open_to_close)      v |= PF.SET_OPEN_TO_CLOSE;
    return v;
  };

  const handleAuctionStartChange = (v: YN) => {
    if (v === 'Y' && auctionEnd === 'Y') setAuctionEnd('N');
    setAuctionStart(v);
  };
  const handleAuctionEndChange = (v: YN) => {
    if (v === 'Y' && auctionStart === 'Y') setAuctionStart('N');
    setAuctionEnd(v);
  };

  const validate = (): string | null => {
    if (!code) return 'Code is missing';
    if (!description) return 'Description is missing';
    if (referencePriceOption !== 'N' && !referencePricePercent.trim())
      return 'Missing Reference Price Percent';
    if (referencePriceOption === 'N' && referencePricePercent)
      return 'Missing Reference Price Option';
    if (auctionEnd === 'Y' && auctionType === 'N') return 'Missing Auction Type';
    if (auctionStart === 'Y' && auctionEnd === 'Y')
      return 'Cannot have both Auction Start and End';
    if (auctionStart === 'Y' && auctionType !== 'N')
      return 'Auction Type is not required with Auction Start, set to None';
    if (auctionEnd === 'N' && auctionType !== 'N')
      return 'Auction End needs to be set to YES when using Auction Type';
    return null;
  };

  const onSubmit = () => {
    const err = validate();
    if (err) return setValidationError(err);
    setConfirmOpen(true);
  };

  const doSend = () => {
    const data: TradingRulePayload = {
      code,
      description: description.trim(),
      orderEntry, orderModify, orderCancel,
      limit, market, hidden, fillOrKill, trigger, sessionOrderType,
      immediate, day, gtc, session,
      continuousMatching,
      loadDBOrders, deleteRedundantOrders, dumpTables, checkPoint,
      tradingAccount, holdingsCheck,
      referencePriceOption, referencePricePercent,
      maximumValue, minimumValue, hiddenQtyPercent,
      betterPrice, betterQuantity,
      preFunction: 0,
      postFunction: getPostFunctionValue(),
      auctionStart, auctionEnd, auctionType,
      sessionType,
    };
    const ok = sendTradingRuleModify(data, userId);
    setConfirmOpen(false);
    if (!ok) { setValidationError('The socket is not open. Try again.'); return; }
    router.back();
  };

  return (
    <View style={[styles.container, { backgroundColor: DarkTheme.background }]}>
      <View style={styles.toolbar}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Text style={[styles.backText, { color: DarkTheme.codeText }]}>‹ Back</Text>
        </TouchableOpacity>
        <Text style={[styles.toolbarTitle, { color: DarkTheme.text }]}>Modify Trading Rule</Text>
        <View style={{ width: 60 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={{ marginTop: 12 }}>
          <Text style={[styles.label, { color: DarkTheme.textMuted }]}>Code (read-only)</Text>
          <TextInput
            value={code}
            editable={false}
            style={[styles.input, { color: DarkTheme.textMuted, borderColor: DarkTheme.cellBorder, backgroundColor: DarkTheme.surfaceAlt }]}
          />
        </View>

        <View style={{ marginTop: 12 }}>
          <Text style={[styles.label, { color: DarkTheme.textMuted }]}>Description</Text>
          <TextInput
            value={description}
            onChangeText={setDescription}
            placeholderTextColor={DarkTheme.textMuted}
            style={[styles.input, { color: DarkTheme.text, borderColor: DarkTheme.cellBorder, backgroundColor: DarkTheme.surface }]}
          />
        </View>

        <Section title="Order Functionality">
          <SwitchRow label="Order Entry" value={orderEntry} onChange={setOrderEntry} />
          <SwitchRow label="Order Modify" value={orderModify} onChange={setOrderModify} />
          <SwitchRow label="Order Cancel" value={orderCancel} onChange={setOrderCancel} />
        </Section>

        <Section title="Order Types">
          <SwitchRow label="Limit" value={limit} onChange={setLimit} />
          <SwitchRow label="Market" value={market} onChange={setMarket} />
          <SwitchRow label="Hidden" value={hidden} onChange={setHidden} />
          <SwitchRow label="Fill or Kill" value={fillOrKill} onChange={setFillOrKill} />
          <SwitchRow label="Schedule" value={sessionOrderType} onChange={setSessionOrderType} />
          <SwitchRow label="Trigger" value={trigger} onChange={setTrigger} />
        </Section>

        <Section title="Durations">
          <SwitchRow label="Immediate" value={immediate} onChange={setImmediate} />
          <SwitchRow label="Session" value={session} onChange={setSession} />
          <SwitchRow label="Day" value={day} onChange={setDay} />
          <SwitchRow label="GTC" value={gtc} onChange={setGtc} />
        </Section>

        <Section title="Matching">
          <SwitchRow label="Continuous Matching" value={continuousMatching} onChange={setContinuousMatching} />
        </Section>

        <Section title="Validations Checks">
          <SwitchRow label="Trading Account" value={tradingAccount} onChange={setTradingAccount} />
          <Select label="Holdings" value={holdingsCheck} options={HOLDINGS_OPTIONS} onChange={setHoldingsCheck} placeholder="Select Holdings" />
        </Section>

        <Section title="Reference Price">
          <Select
            label="Option"
            value={referencePriceOption}
            options={REF_PRICE_OPTIONS}
            onChange={(v) => { setReferencePriceOption(v); if (v === 'N') setReferencePricePercent(''); }}
            placeholder="Select Option"
          />
          <View style={{ marginTop: 12 }}>
            <Text style={[styles.label, { color: DarkTheme.textMuted }]}>Percent</Text>
            <TextInput
              value={referencePricePercent}
              onChangeText={setReferencePricePercent}
              keyboardType="numeric"
              style={[styles.input, { color: DarkTheme.text, borderColor: DarkTheme.cellBorder, backgroundColor: DarkTheme.surface }]}
            />
          </View>
        </Section>

        <Section title="Order Values">
          <View style={{ marginTop: 12 }}>
            <Text style={[styles.label, { color: DarkTheme.textMuted }]}>Max value</Text>
            <TextInput value={maximumValue} onChangeText={setMaximumValue} keyboardType="numeric"
              style={[styles.input, { color: DarkTheme.text, borderColor: DarkTheme.cellBorder, backgroundColor: DarkTheme.surface }]} />
          </View>
          <View style={{ marginTop: 12 }}>
            <Text style={[styles.label, { color: DarkTheme.textMuted }]}>Min Value</Text>
            <TextInput value={minimumValue} onChangeText={setMinimumValue} keyboardType="numeric"
              style={[styles.input, { color: DarkTheme.text, borderColor: DarkTheme.cellBorder, backgroundColor: DarkTheme.surface }]} />
          </View>
          <View style={{ marginTop: 12 }}>
            <Text style={[styles.label, { color: DarkTheme.textMuted }]}>Hidden %</Text>
            <TextInput value={hiddenQtyPercent} onChangeText={setHiddenQtyPercent} keyboardType="numeric" editable={hidden === 'Y'}
              style={[styles.input, { color: DarkTheme.text, borderColor: DarkTheme.cellBorder, backgroundColor: hidden === 'Y' ? DarkTheme.surface : DarkTheme.surfaceAlt }]} />
          </View>
        </Section>

        <Section title="Better Validations">
          <SwitchRow label="Improve Price" value={betterPrice} onChange={setBetterPrice} />
          <SwitchRow label="Improve Quantity" value={betterQuantity} onChange={setBetterQuantity} />
        </Section>

        <Section title="Post Function Flags">
          <SwitchRow label="Close is Last Auction" value={postFlags.closeIsLastAuctionPrice ? 'Y' : 'N'} onChange={() => togglePostFlag('closeIsLastAuctionPrice')} />
          <SwitchRow label="Close is LTP" value={postFlags.closeIsLtp ? 'Y' : 'N'} onChange={() => togglePostFlag('closeIsLtp')} />
          <SwitchRow label="Close is VWAP" value={postFlags.closeIsVwap ? 'Y' : 'N'} onChange={() => togglePostFlag('closeIsVwap')} />
          <SwitchRow label="Set Close to Open" value={postFlags.set_open_to_close ? 'Y' : 'N'} onChange={() => togglePostFlag('set_open_to_close')} />
          <SwitchRow label="Cancel Session Orders" value={postFlags.withdrawSessionOrders ? 'Y' : 'N'} onChange={() => togglePostFlag('withdrawSessionOrders')} />
          <SwitchRow label="Cancel Day Orders" value={postFlags.withdrawDayOrders ? 'Y' : 'N'} onChange={() => togglePostFlag('withdrawDayOrders')} />
          <SwitchRow label="Cancel GTC Orders" value={postFlags.withdraw_gtc_orders ? 'Y' : 'N'} onChange={() => togglePostFlag('withdraw_gtc_orders')} />
          <SwitchRow label="Unload Open Orders" value={postFlags.removeOpenOrders ? 'Y' : 'N'} onChange={() => togglePostFlag('removeOpenOrders')} />
          <SwitchRow label="EOD Checks" value={postFlags.eodChecks ? 'Y' : 'N'} onChange={() => togglePostFlag('eodChecks')} />
          <SwitchRow label="Clean Up" value={postFlags.cleanUp ? 'Y' : 'N'} onChange={() => togglePostFlag('cleanUp')} />
          <SwitchRow label="New Period Setup" value={postFlags.new_period_setup ? 'Y' : 'N'} onChange={() => togglePostFlag('new_period_setup')} />
          <SwitchRow label="Roll Date" value={postFlags.roll_date ? 'Y' : 'N'} onChange={() => togglePostFlag('roll_date')} />
        </Section>

        <Section title="Auction Settings">
          <SwitchRow label="Start" value={auctionStart} onChange={handleAuctionStartChange} />
          <SwitchRow label="End" value={auctionEnd} onChange={handleAuctionEndChange} />
          <Select label="Type" value={auctionType} options={AUCTION_TYPE_OPTIONS} onChange={setAuctionType} placeholder="Select Type" />
        </Section>

        <Section title="Other Settings">
          <SwitchRow label="Load DB Orders" value={loadDBOrders} onChange={setLoadDBOrders} />
          <SwitchRow label="Delete Redundant Orders" value={deleteRedundantOrders} onChange={setDeleteRedundantOrders} />
          <Select label="Check Point" value={checkPoint} options={CHECKPOINT_OPTIONS} onChange={setCheckPoint} placeholder="Select Check Point" />
          <Select label="Dump Tables" value={dumpTables} options={DUMP_TABLE_OPTIONS} onChange={setDumpTables} placeholder="Select Dump Tables" />
          <Select label="Session Type" value={sessionType} options={SESSION_TYPE_OPTIONS} onChange={setSessionType} placeholder="Select Session Type" />
        </Section>

        <View style={styles.actions}>
          <TouchableOpacity style={[styles.button, { backgroundColor: DarkTheme.surface, borderColor: DarkTheme.cellBorder, borderWidth: 1 }]} onPress={() => router.back()}>
            <Text style={[styles.buttonText, { color: DarkTheme.text }]}>Cancel</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.button, { backgroundColor: DarkTheme.accent }]} onPress={onSubmit}>
            <Text style={styles.buttonText}>Submit</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      <ConfirmDialog
        visible={validationError !== null}
        title="Modify Trading Rule"
        message={validationError ?? ''}
        variant="error"
        actions={[{ label: 'OK', style: 'default', onPress: () => {} }]}
        onClose={() => setValidationError(null)}
      />
      <ConfirmDialog
        visible={confirmOpen}
        title="Modify Trading Rule"
        message={`Update trading rule ${code}?`}
        variant="default"
        actions={[
          { label: 'Back', style: 'cancel', onPress: () => {} },
          { label: 'Update', style: 'success', onPress: doSend },
        ]}
        onClose={() => setConfirmOpen(false)}
      />
    </View>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <Text style={[styles.sectionTitle, { color: DarkTheme.textMuted }]}>{title}</Text>
      <View style={{ gap: 6 }}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingTop: 40 },
  toolbar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 8 },
  toolbarTitle: { fontSize: 18, fontWeight: 'bold' },
  backBtn: { paddingVertical: 6, paddingHorizontal: 4, width: 60 },
  backText: { fontSize: 16, fontWeight: 'bold' },
  scroll: { padding: 16, paddingBottom: 40 },
  label: { fontSize: 13, marginBottom: 6 },
  input: { height: 48, borderWidth: 1, borderRadius: 8, paddingHorizontal: 12, fontSize: 16 },
  section: { marginTop: 20 },
  sectionTitle: { fontSize: 12, fontWeight: 'bold', textTransform: 'uppercase', marginBottom: 8 },
  switchRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6 },
  actions: { flexDirection: 'row', gap: 12, marginTop: 32 },
  button: { flex: 1, paddingVertical: 14, borderRadius: 8, alignItems: 'center' },
  buttonText: { color: '#fff', fontWeight: 'bold', fontSize: 15 },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', padding: 24 },
  sheet: { borderRadius: 12, borderWidth: 1, padding: 12, maxHeight: '80%' },
  sheetTitle: { fontSize: 16, fontWeight: 'bold', marginBottom: 8 },
  sheetRow: { paddingVertical: 12, paddingHorizontal: 8, borderRadius: 6 },
});