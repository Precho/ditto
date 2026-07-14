import { ScrollView, StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import type { Todo } from '@/hooks/use-todos';

import { ThemedText } from './themed-text';
import { ThemedView } from './themed-view';

type TodoListProps = {
  todos: Todo[];
  connected: boolean;
};

export function TodoList({ todos, connected }: TodoListProps) {
  if (!connected) return null;

  return (
    <ThemedView style={styles.container}>
      <View style={styles.header}>
        <ThemedText type="smallBold" themeColor="textSecondary">
          TODOS
        </ThemedText>

        <ThemedView type="backgroundSelected" style={styles.countBadge}>
          <ThemedText type="small">{todos.length}</ThemedText>
        </ThemedView>
      </View>

      {todos.length === 0 ? (
        <ThemedText themeColor="textSecondary" style={styles.emptyText}>
          No todos yet — waiting for sync…
        </ThemedText>
      ) : (
        <ScrollView
          style={styles.list}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
        >
          {todos.map((todo) => (
            <TodoRow key={todo._id} todo={todo} />
          ))}
        </ScrollView>
      )}
    </ThemedView>
  );
}

function TodoRow({ todo }: { todo: Todo }) {
  return (
    <ThemedView type="backgroundElement" style={styles.row}>
      <View style={[styles.checkbox, todo.completed && styles.checkboxChecked]}>
        {todo.completed && <ThemedText style={styles.checkmark}>✓</ThemedText>}
      </View>

      <View style={styles.rowText}>
        <ThemedText
          numberOfLines={1}
          themeColor={todo.completed ? 'textSecondary' : 'text'}
          style={todo.completed && styles.completedTitle}
        >
          {todo.title}
        </ThemedText>

        <ThemedText type="small" themeColor="textSecondary">
          {new Date(todo.createdAt).toLocaleString()}
        </ThemedText>
      </View>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    alignSelf: 'stretch',
    flex: 1,
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  countBadge: {
    borderRadius: Spacing.four,
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.half,
    minWidth: 24,
    alignItems: 'center',
  },
  emptyText: {
    textAlign: 'center',
    paddingVertical: Spacing.four,
  },
  list: {
    flex: 1,
  },
  listContent: {
    gap: Spacing.two,
    paddingBottom: Spacing.three,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    padding: Spacing.three,
    borderRadius: Spacing.three,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: '#3c87f7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxChecked: {
    backgroundColor: '#3c87f7',
  },
  checkmark: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '700',
    lineHeight: 14,
  },
  rowText: {
    flex: 1,
    gap: Spacing.half,
  },
  completedTitle: {
    textDecorationLine: 'line-through',
  },
});
