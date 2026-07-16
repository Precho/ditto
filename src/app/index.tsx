import {
  Button,
  PermissionsAndroid,
  Platform,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AnimatedIcon } from '@/components/animated-icon';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { TodoList } from '@/components/todo-list';
import { BottomTabInset, MaxContentWidth, Spacing } from '@/constants/theme';
import { useDittoContext } from '@/context/ditto-context';
import { useTodos } from '@/hooks/use-ditto';

const requestPermissions = async () => {
  if (Platform.OS !== 'android') return;

  const granted = await PermissionsAndroid.requestMultiple([
    PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
    PermissionsAndroid.PERMISSIONS.BLUETOOTH_ADVERTISE,
    PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
    PermissionsAndroid.PERMISSIONS.NEARBY_WIFI_DEVICES,
  ]);

  Object.entries(granted).forEach(([permission, result]) => {
    console.log(`${permission}: ${result}`);
  });
};

const HomeScreen = () => {
  const { status, error: connectionError, connect } = useDittoContext();
  const { items: todos, error: todosError } = useTodos();
  const isConnected = status === 'connected';
  const error = connectionError ?? todosError;

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <ThemedView style={styles.heroSection}>
          <AnimatedIcon />

          <ThemedText type="title">Welcome to Ditto</ThemedText>

          <View style={styles.statusRow}>
            <View
              style={[
                styles.statusDot,
                isConnected && styles.statusDotConnected,
              ]}
            />
            <ThemedText themeColor="textSecondary">
              {isConnected ? 'Connected' : 'Not connected'}
            </ThemedText>
          </View>

          {error && (
            <ThemedText themeColor="textSecondary" style={styles.errorText}>
              {error}
            </ThemedText>
          )}
        </ThemedView>

        <ThemedView style={styles.stepContainer}>
          <Button title="1. Request Permissions" onPress={requestPermissions} />

          <Button title="2. Initialize Ditto" onPress={connect} />
        </ThemedView>

        <TodoList todos={todos} connected={isConnected} />
      </SafeAreaView>
    </ThemedView>
  );
};

export default HomeScreen;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    flexDirection: 'row',
  },
  safeArea: {
    flex: 1,
    paddingHorizontal: Spacing.four,
    alignItems: 'center',
    gap: Spacing.three,
    paddingBottom: BottomTabInset + Spacing.three,
    maxWidth: MaxContentWidth,
  },
  heroSection: {
    alignItems: 'center',
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.four,
    gap: Spacing.three,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#B0B4BA',
  },
  statusDotConnected: {
    backgroundColor: '#34C759',
  },
  errorText: {
    color: '#FF3B30',
  },
  stepContainer: {
    alignSelf: 'stretch',
    gap: Spacing.three,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.four,
    borderRadius: Spacing.four,
  },
});
