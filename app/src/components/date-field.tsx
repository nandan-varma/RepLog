import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { Pressable, Text, View } from 'react-native';

const dateText = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
const timeText = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' });

interface DateFieldProps {
  value: Date;
  mode: 'date' | 'time' | 'datetime';
  onChange: (date: Date) => void;
  maximumDate?: Date;
}

/**
 * iOS shows the system's compact inline picker. Android has no inline picker (rendering one pops a
 * dialog immediately), so it shows the value as chips that open the native dialogs on tap.
 */
export function DateField({ value, mode, onChange, maximumDate }: DateFieldProps) {
  if (process.env.EXPO_OS === 'ios') {
    return <DateTimePicker value={value} mode={mode} display="compact" style={{ minHeight: 44 }} maximumDate={maximumDate} onValueChange={(_, d) => onChange(d)} />;
  }

  const open = (part: 'date' | 'time') =>
    DateTimePickerAndroid.open({
      value,
      mode: part,
      maximumDate,
      onValueChange: (_, picked) => {
        // Keep the half that wasn't edited.
        const next = new Date(value);
        if (part === 'date') next.setFullYear(picked.getFullYear(), picked.getMonth(), picked.getDate());
        else next.setHours(picked.getHours(), picked.getMinutes());
        onChange(next);
      },
    });

  return (
    <View className="flex-row flex-wrap gap-2">
      {mode !== 'time' ? <Chip label={dateText.format(value)} onPress={() => open('date')} /> : null}
      {mode !== 'date' ? <Chip label={timeText.format(value)} onPress={() => open('time')} /> : null}
    </View>
  );
}

function Chip({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} className="min-h-11 min-w-11 justify-center rounded-lg bg-default px-3 active:opacity-70">
      <Text className="text-subhead font-medium text-foreground">{label}</Text>
    </Pressable>
  );
}