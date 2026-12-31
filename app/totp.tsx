// app/totp.tsx
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { DarkTheme } from '../src/common/theme';
import { useAppSelector } from '../src/redux/hooks';
import { onTotpEvent } from '../src/services/process_message';
import { sendTotpConfirm, sendTotpEnroll, sendTotpUri } from '../src/services/totp_messages';

export default function TotpScreen() {
  const router = useRouter();
  const userId = useAppSelector((s: any) => s.globals.tsUserId);
  const [step, setStep] = useState<'idle' | 'waiting' | 'enrolled' | 'confirmed'>('idle');
  const [uri, setUri] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    const offReply = onTotpEvent('reply', (u) => { setUri(u); setError(''); setStep('enrolled'); });
    const offErr = onTotpEvent('error', (msg) => { setError(msg); setStep('idle'); });
    const offConfirm = onTotpEvent('confirmReply', () => { setError(''); setStep('confirmed'); });
    return () => { offReply(); offErr(); offConfirm(); };
  }, []);

  const onEnable = () => {
    setUri(''); setCode(''); setError('');
    setStep('waiting');
    sendTotpEnroll(userId, userId);
  };

  const onConfirm = () => {
    if (!code || code.length < 6) { setError('Enter the 6-digit code'); return; }
    sendTotpConfirm(userId, userId, code.trim());
  };

  const onShowQr = () => {
    setUri(''); setError('');
    setStep('waiting');
    sendTotpUri(userId, userId);
  };

  return (
    <View style={[styles.container, { backgroundColor: DarkTheme.background }]}>
      <View style={styles.toolbar}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Text style={[styles.backText, { color: DarkTheme.codeText }]}>‹ Back</Text>
        </TouchableOpacity>
        <Text style={[styles.title, { color: DarkTheme.text }]}>Two-Factor Auth</Text>
        <View style={{ width: 60 }} />
      </View>

      <ScrollView contentContainerStyle={{ padding: 16 }}>
        {step === 'idle' && (
          <>
            <TouchableOpacity style={[styles.button, { backgroundColor: DarkTheme.accent }]} onPress={onEnable}>
              <Text style={styles.buttonText}>Enable 2FA</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.button, { backgroundColor: DarkTheme.surface, borderColor: DarkTheme.cellBorder, borderWidth: 1, marginTop: 12 }]} onPress={onShowQr}>
              <Text style={[styles.buttonText, { color: DarkTheme.text }]}>Show 2FA QR</Text>
            </TouchableOpacity>
          </>
        )}

        {step === 'waiting' && <Text style={{ color: DarkTheme.textMuted }}>Please wait…</Text>}

        {step === 'enrolled' && (
          <>
            <Text style={{ color: DarkTheme.text, marginBottom: 12 }}>
              Scan this QR code with your authenticator app:
            </Text>
            <View style={{ backgroundColor: '#fff', padding: 16, borderRadius: 8, alignSelf: 'center', marginVertical: 16 }}>
            <QRCode value={uri} size={240} color="#000" backgroundColor="#fff" />
            </View>
            <Text style={{ color: DarkTheme.textMuted, fontSize: 11, marginBottom: 8 }}>
              Or enter this key manually: {uri.split('secret=')[1]?.split('&')[0]}
            </Text>
            <TextInput
              value={code}
              onChangeText={setCode}
              keyboardType="number-pad"
              maxLength={6}
              placeholder="123456"
              placeholderTextColor={DarkTheme.textMuted}
              style={[styles.input, { color: DarkTheme.text, borderColor: DarkTheme.cellBorder, backgroundColor: DarkTheme.surface }]}
            />
            <TouchableOpacity style={[styles.button, { backgroundColor: DarkTheme.positive, marginTop: 12 }]} onPress={onConfirm}>
              <Text style={styles.buttonText}>Confirm</Text>
            </TouchableOpacity>
          </>
        )}

        {step === 'confirmed' && (
          <Text style={{ color: DarkTheme.positive, fontWeight: 'bold' }}>✅ Two-factor authentication is now enabled.</Text>
        )}

        {error ? <Text style={{ color: DarkTheme.negative, marginTop: 12 }}>{error}</Text> : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingTop: 40 },
  toolbar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 8 },
  title: { fontSize: 18, fontWeight: 'bold' },
  backBtn: { paddingVertical: 6, paddingHorizontal: 4, width: 60 },
  backText: { fontSize: 16, fontWeight: 'bold' },
  button: { paddingVertical: 14, borderRadius: 8, alignItems: 'center' },
  buttonText: { color: '#fff', fontWeight: 'bold', fontSize: 15 },
  input: { height: 48, borderWidth: 1, borderRadius: 8, paddingHorizontal: 12, fontSize: 16, marginTop: 8 },
});