import { useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useStore } from '../data/store';
import { useI18n } from '../i18n/I18n';
import { REPORT_REASONS, type ReportReason } from '../lib/types';
import { Button, C, T } from './ui';

type Step = 'menu' | 'report' | 'block' | 'done';

/**
 * Report / block flow for one person. Used from a Discover card and from the chat.
 * `onDone` runs after a block or report went through (e.g. to leave the chat).
 */
export function SafetySheet({
  profileId,
  name,
  visible,
  onClose,
  onDone,
}: {
  profileId: string;
  name: string;
  visible: boolean;
  onClose: () => void;
  onDone?: () => void;
}) {
  const { t, row, text } = useI18n();
  const { block, report } = useStore();
  const [step, setStep] = useState<Step>('menu');
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [details, setDetails] = useState('');
  const [busy, setBusy] = useState(false);
  const [doneMsg, setDoneMsg] = useState('');
  const [error, setError] = useState<string | null>(null);

  const reset = () => {
    setStep('menu');
    setReason(null);
    setDetails('');
    setBusy(false);
    setError(null);
  };
  const close = () => {
    const finished = step === 'done';
    reset();
    onClose();
    if (finished) onDone?.();
  };

  const run = async (action: () => Promise<void>, msg: string) => {
    setBusy(true);
    setError(null);
    try {
      await action();
      setDoneMsg(msg);
      setStep('done');
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={close}>
      <Pressable style={styles.backdrop} onPress={busy ? undefined : close} accessibilityLabel={t.close}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.center}>
          {/* Stop taps inside the sheet from closing it. */}
          <Pressable style={styles.sheet} onPress={() => {}}>
            {step === 'menu' && (
              <View style={{ gap: 10 }}>
                <T style={styles.title}>{name}</T>
                <Button title={`🚩 ${t.report}`} variant="secondary" onPress={() => setStep('report')} />
                <Button title={`⛔ ${t.block}`} variant="secondary" onPress={() => setStep('block')} />
                <Button title={t.cancel} variant="ghost" onPress={close} />
              </View>
            )}

            {step === 'block' && (
              <View style={{ gap: 14 }}>
                <T style={styles.title}>{t.block}</T>
                <T style={{ color: C.muted }}>{t.blockConfirm(name)}</T>
                <Button title={t.block} onPress={() => run(() => block(profileId), t.blockDone(name))} loading={busy} />
                <Button title={t.cancel} variant="ghost" onPress={close} disabled={busy} />
              </View>
            )}

            {step === 'report' && (
              <ScrollView contentContainerStyle={{ gap: 10 }} keyboardShouldPersistTaps="handled">
                <T style={styles.title}>{t.reportTitle(name)}</T>
                <T style={{ color: C.muted }}>{t.reportWhy}</T>
                {REPORT_REASONS.map((r) => {
                  const on = reason === r;
                  return (
                    <Pressable
                      key={r}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: on }}
                      onPress={() => setReason(r)}
                      style={[row, styles.option, on && styles.optionOn]}
                    >
                      <View style={[styles.radio, on && styles.radioOn]} />
                      <T style={{ flex: 1 }}>{t.reasons[r]}</T>
                    </Pressable>
                  );
                })}
                <TextInput
                  value={details}
                  onChangeText={setDetails}
                  placeholder={t.reportDetails}
                  placeholderTextColor={C.muted}
                  multiline
                  maxLength={1000}
                  style={[styles.input, text]}
                />
                <T style={{ color: C.muted, fontSize: 12 }}>{t.reportNote}</T>
                <Button
                  title={t.reportSend}
                  onPress={() => reason && run(() => report(profileId, reason, details), t.reportDone)}
                  disabled={!reason}
                  loading={busy}
                />
                <Button title={t.cancel} variant="ghost" onPress={close} disabled={busy} />
              </ScrollView>
            )}

            {step === 'done' && (
              <View style={{ gap: 16, alignItems: 'center' }}>
                <Text style={{ fontSize: 40 }}>✓</Text>
                <T style={{ textAlign: 'center', fontSize: 17 }}>{doneMsg}</T>
                <Button title={t.close} onPress={close} style={{ alignSelf: 'stretch' }} />
              </View>
            )}

            {error && (
              <T style={{ color: C.accent, marginTop: 8 }}>
                {t.somethingWrong}: {error}
              </T>
            )}
          </Pressable>
        </KeyboardAvoidingView>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)' },
  center: { flex: 1, justifyContent: 'center', padding: 20 },
  sheet: {
    backgroundColor: C.surface,
    borderRadius: 20,
    padding: 20,
    maxHeight: '90%',
    width: '100%',
    maxWidth: 440,
    alignSelf: 'center',
  },
  title: { fontSize: 20, fontWeight: '800' },
  option: { alignItems: 'center', gap: 12, padding: 12, borderRadius: 12, borderWidth: 1, borderColor: C.border },
  optionOn: { borderColor: C.accent, backgroundColor: '#3A1F2C' },
  radio: { width: 18, height: 18, borderRadius: 9, borderWidth: 2, borderColor: C.muted },
  radioOn: { borderColor: C.accent, backgroundColor: C.accent },
  input: {
    backgroundColor: C.bg,
    borderColor: C.border,
    borderWidth: 1,
    borderRadius: 12,
    color: C.text,
    fontSize: 15,
    padding: 12,
    minHeight: 70,
    textAlignVertical: 'top',
  },
});
