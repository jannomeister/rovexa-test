import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { foodAnalyzeUrl } from '@/constants/api';
import { Colors } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useThemeColor } from '@/hooks/use-theme-color';
import {
  EditableMealFields,
  FoodAnalysisResult,
  SavedMeal,
  parseEditableFields,
  toEditableFields,
} from '@/types/food';

type ScreenPhase = 'idle' | 'loading' | 'result' | 'error';

export default function CalorieScreen() {
  const colorScheme = useColorScheme() ?? 'light';
  const colors = Colors[colorScheme];
  const borderColor = useThemeColor({ light: '#D0D7DE', dark: '#30363D' }, 'icon');
  const inputBackground = useThemeColor({ light: '#F6F8FA', dark: '#21262D' }, 'background');

  const [imageUri, setImageUri] = useState<string | null>(null);
  const [imageBase64, setImageBase64] = useState<string | null>(null);
  const [mimeType, setMimeType] = useState('image/jpeg');
  const [phase, setPhase] = useState<ScreenPhase>('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<FoodAnalysisResult | null>(null);
  const [fields, setFields] = useState<EditableMealFields | null>(null);
  const [savedMeals, setSavedMeals] = useState<SavedMeal[]>([]);

  const canAnalyze = Boolean(imageBase64) && phase !== 'loading';
  const canSave = Boolean(fields && analysis?.isFood);

  const statusMessage = useMemo(() => {
    if (phase === 'error' && errorMessage) {
      return errorMessage;
    }
    if (analysis && !analysis.isFood) {
      return analysis.message ?? 'This does not look like food. Try another photo.';
    }
    if (analysis?.message && analysis.confidence !== 'high') {
      return analysis.message;
    }
    return null;
  }, [analysis, errorMessage, phase]);

  const pickImage = useCallback(async () => {
    setErrorMessage(null);

    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(
        'Photo access needed',
        'Allow photo library access so you can pick a meal photo to analyze.',
      );
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      quality: 0.7,
      base64: true,
    });

    if (result.canceled || !result.assets[0]) {
      return;
    }

    const asset = result.assets[0];
    setImageUri(asset.uri);
    setImageBase64(asset.base64 ?? null);
    setMimeType(asset.mimeType ?? 'image/jpeg');
    setAnalysis(null);
    setFields(null);
    setPhase('idle');

    if (!asset.base64) {
      setPhase('error');
      setErrorMessage('Could not read that photo. Please pick a different image.');
    }
  }, []);

  const analyzePhoto = useCallback(async () => {
    if (!imageBase64) {
      return;
    }

    setPhase('loading');
    setErrorMessage(null);
    setAnalysis(null);
    setFields(null);

    try {
      const response = await fetch(foodAnalyzeUrl(), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64,
          mimeType,
        }),
      });

      const payload = (await response.json()) as FoodAnalysisResult & {
        message?: string | string[];
      };

      if (!response.ok) {
        const serverMessage = Array.isArray(payload.message)
          ? payload.message[0]
          : payload.message;
        throw new Error(
          typeof serverMessage === 'string'
            ? serverMessage
            : 'Could not analyze this photo. Please try again.',
        );
      }

      setAnalysis(payload);
      setFields(toEditableFields(payload));
      setPhase('result');
    } catch (error) {
      setPhase('error');
      setErrorMessage(
        error instanceof Error ? error.message : 'Something went wrong. Please try again.',
      );
    }
  }, [imageBase64, mimeType]);

  const updateField = useCallback((key: keyof EditableMealFields, value: string) => {
    setFields((current) => (current ? { ...current, [key]: value } : current));
  }, []);

  const saveMeal = useCallback(() => {
    if (!fields || !analysis?.isFood) {
      return;
    }

    const parsed = parseEditableFields(fields);
    if (!parsed) {
      Alert.alert('Check your entries', 'Enter a food name and valid non-negative numbers.');
      return;
    }

    const savedMeal: SavedMeal = {
      ...parsed,
      confidence: analysis.confidence,
      message: analysis.message,
      id: `${Date.now()}`,
      savedAt: new Date().toISOString(),
    };

    setSavedMeals((current) => [savedMeal, ...current]);
    Alert.alert('Saved', `${savedMeal.foodName} added to this session.`);

    setImageUri(null);
    setImageBase64(null);
    setAnalysis(null);
    setFields(null);
    setPhase('idle');
    setErrorMessage(null);
  }, [analysis, fields]);

  const resetScreen = useCallback(() => {
    setImageUri(null);
    setImageBase64(null);
    setAnalysis(null);
    setFields(null);
    setPhase('idle');
    setErrorMessage(null);
  }, []);

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <ThemedText type="title">Meal calories</ThemedText>
          <ThemedText style={styles.subtitle}>
            Pick a meal photo, get an AI estimate, edit it, then save for this session.
          </ThemedText>

          <ThemedView style={[styles.card, { borderColor }]}>
            {imageUri ? (
              <Image source={{ uri: imageUri }} style={styles.preview} contentFit="cover" />
            ) : (
              <View style={[styles.previewPlaceholder, { borderColor }]}>
                <ThemedText style={styles.placeholderText}>No photo selected</ThemedText>
              </View>
            )}

            <View style={styles.row}>
              <ActionButton label="Choose photo" onPress={pickImage} tint={colors.tint} />
              {imageUri ? (
                <ActionButton label="Clear" onPress={resetScreen} tint={colors.icon} secondary />
              ) : null}
            </View>

            <ActionButton
              label={phase === 'loading' ? 'Analyzing…' : 'Analyze photo'}
              onPress={analyzePhoto}
              tint={colors.tint}
              disabled={!canAnalyze}
              loading={phase === 'loading'}
            />
          </ThemedView>

          {statusMessage ? (
            <ThemedView style={[styles.banner, styles.warningBanner, { borderColor: '#D4A72C' }]}>
              <ThemedText style={styles.bannerText}>{statusMessage}</ThemedText>
            </ThemedView>
          ) : null}

          {phase === 'result' && fields && analysis?.isFood ? (
            <ThemedView style={[styles.card, { borderColor }]}>
              <ThemedText type="subtitle">Review and edit</ThemedText>
              <ThemedText style={styles.helperText}>
                Confidence: {analysis.confidence}. Adjust anything that looks off before saving.
              </ThemedText>

              <Field
                label="Food"
                value={fields.foodName}
                onChangeText={(value) => updateField('foodName', value)}
                backgroundColor={inputBackground}
                borderColor={borderColor}
                textColor={colors.text}
              />
              <Field
                label="Calories"
                value={fields.calories}
                onChangeText={(value) => updateField('calories', value)}
                keyboardType="numeric"
                backgroundColor={inputBackground}
                borderColor={borderColor}
                textColor={colors.text}
              />
              <View style={styles.macroRow}>
                <Field
                  label="Protein (g)"
                  value={fields.proteinG}
                  onChangeText={(value) => updateField('proteinG', value)}
                  keyboardType="numeric"
                  backgroundColor={inputBackground}
                  borderColor={borderColor}
                  textColor={colors.text}
                  compact
                />
                <Field
                  label="Carbs (g)"
                  value={fields.carbsG}
                  onChangeText={(value) => updateField('carbsG', value)}
                  keyboardType="numeric"
                  backgroundColor={inputBackground}
                  borderColor={borderColor}
                  textColor={colors.text}
                  compact
                />
                <Field
                  label="Fat (g)"
                  value={fields.fatG}
                  onChangeText={(value) => updateField('fatG', value)}
                  keyboardType="numeric"
                  backgroundColor={inputBackground}
                  borderColor={borderColor}
                  textColor={colors.text}
                  compact
                />
              </View>

              <ActionButton label="Save meal" onPress={saveMeal} tint={colors.tint} disabled={!canSave} />
            </ThemedView>
          ) : null}

          {savedMeals.length > 0 ? (
            <ThemedView style={[styles.card, { borderColor }]}>
              <ThemedText type="subtitle">Saved this session</ThemedText>
              {savedMeals.map((meal) => (
                <View key={meal.id} style={[styles.savedItem, { borderColor }]}>
                  <ThemedText type="defaultSemiBold">{meal.foodName}</ThemedText>
                  <ThemedText>
                    {meal.calories} kcal · P {meal.proteinG}g · C {meal.carbsG}g · F {meal.fatG}g
                  </ThemedText>
                </View>
              ))}
            </ThemedView>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function Field({
  label,
  value,
  onChangeText,
  keyboardType = 'default',
  backgroundColor,
  borderColor,
  textColor,
  compact = false,
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  keyboardType?: 'default' | 'numeric';
  backgroundColor: string;
  borderColor: string;
  textColor: string;
  compact?: boolean;
}) {
  return (
    <View style={[styles.field, compact && styles.compactField]}>
      <ThemedText type="defaultSemiBold">{label}</ThemedText>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        keyboardType={keyboardType}
        style={[
          styles.input,
          compact && styles.compactInput,
          { backgroundColor, borderColor, color: textColor },
        ]}
      />
    </View>
  );
}

function ActionButton({
  label,
  onPress,
  tint,
  disabled = false,
  loading = false,
  secondary = false,
}: {
  label: string;
  onPress: () => void;
  tint: string;
  disabled?: boolean;
  loading?: boolean;
  secondary?: boolean;
}) {
  const primaryBackground = Colors.light.tint;

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        styles.button,
        secondary
          ? [styles.secondaryButton, { borderColor: tint }]
          : { backgroundColor: primaryBackground },
        (disabled || loading) && styles.buttonDisabled,
        pressed && !disabled && !loading ? styles.buttonPressed : null,
      ]}>
      {loading ? (
        <ActivityIndicator color={secondary ? tint : '#fff'} />
      ) : (
        <Text
          style={[
            styles.buttonText,
            secondary ? { color: tint } : styles.primaryButtonText,
          ]}>
          {label}
        </Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  content: {
    padding: 20,
    gap: 16,
    paddingBottom: 40,
  },
  subtitle: {
    opacity: 0.8,
  },
  card: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 16,
    gap: 12,
  },
  preview: {
    width: '100%',
    height: 220,
    borderRadius: 12,
  },
  previewPlaceholder: {
    width: '100%',
    height: 220,
    borderRadius: 12,
    borderWidth: 1,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
  },
  placeholderText: {
    opacity: 0.6,
  },
  row: {
    flexDirection: 'row',
    gap: 12,
  },
  button: {
    flex: 1,
    minHeight: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  secondaryButton: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: '#687076',
  },
  buttonDisabled: {
    opacity: 0.5,
  },
  buttonPressed: {
    opacity: 0.85,
  },
  buttonText: {
    fontWeight: '600',
    fontSize: 16,
  },
  primaryButtonText: {
    color: '#fff',
  },
  banner: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
  },
  warningBanner: {
    backgroundColor: 'rgba(212, 167, 44, 0.12)',
  },
  bannerText: {
    lineHeight: 22,
  },
  helperText: {
    opacity: 0.75,
  },
  field: {
    gap: 6,
  },
  compactField: {
    flex: 1,
  },
  input: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
  },
  compactInput: {
    paddingVertical: 8,
  },
  macroRow: {
    flexDirection: 'row',
    gap: 10,
  },
  savedItem: {
    borderTopWidth: 1,
    paddingTop: 12,
    gap: 4,
  },
});
