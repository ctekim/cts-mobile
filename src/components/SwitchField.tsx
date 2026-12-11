// src/components/SwitchField.tsx
import { StyleSheet, Switch, Text, View } from 'react-native';
import { DarkTheme } from '../common/theme';

export function SwitchField({
  label,
  value,
  onChange,
  disabled = false,
}: {
  label: string;
  value: 'Y' | 'N' | string;
  onChange: (v: 'Y' | 'N') => void;
  disabled?: boolean;
}) {
  const isOn = value === 'Y';
  return (
    <View style={styles.row}>
      <Text style={[styles.label, { color: DarkTheme.text }]}>{label}</Text>
      <Switch
        value={isOn}
        disabled={disabled}
        onValueChange={(v) => onChange(v ? 'Y' : 'N')}
        trackColor={{ false: DarkTheme.surfaceAlt, true: DarkTheme.accent }}
        thumbColor="#fff"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 6 },
  label: { fontSize: 15, flex: 1, marginRight: 12 },
});