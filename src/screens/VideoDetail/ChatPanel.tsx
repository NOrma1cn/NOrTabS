import React, { useState, useRef } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ScrollViewProps } from 'react-native';
import { colors } from '../../theme/colors';

export interface ChatMessage {
  key: string;
  time: number;
  text: string;
  color: string;
  opacity: number;
}

interface ChatPanelProps {
  messages: ChatMessage[];
  visible: boolean;
}

export const ChatPanel: React.FC<ChatPanelProps> = ({ messages, visible }) => {
  const [collapsed, setCollapsed] = useState(false);
  const [atBottom, setAtBottom] = useState(true);
  const scrollRef = useRef<ScrollView | null>(null);
  const autoScrollingRef = useRef(false);

  if (!visible) return null;

  const handleToggle = () => {
    setCollapsed((prev) => !prev);
  };

  const handleContentSizeChange: ScrollViewProps['onContentSizeChange'] = () => {
    if (collapsed) return;
    if (atBottom && scrollRef.current) {
      autoScrollingRef.current = true;
      scrollRef.current.scrollToEnd({ animated: true });
    }
  };

  const handleScroll: ScrollViewProps['onScroll'] = (event) => {
    const { layoutMeasurement, contentOffset, contentSize } = event.nativeEvent;
    const paddingToBottom = 20;
    const isBottom =
      layoutMeasurement.height + contentOffset.y >= contentSize.height - paddingToBottom;

    if (autoScrollingRef.current) {
      if (isBottom) {
        setAtBottom(true);
        autoScrollingRef.current = false;
      }
      return;
    }

    setAtBottom(isBottom);
  };

  const scrollToBottom = () => {
    if (scrollRef.current) {
      autoScrollingRef.current = true;
      scrollRef.current.scrollToEnd({ animated: true });
    }
    setAtBottom(true);
  };

  return (
    <View style={styles.container}>
      <TouchableOpacity style={styles.header} onPress={handleToggle} activeOpacity={0.7}>
        <Text style={styles.headerText}>弹幕聊天</Text>
        <Text style={styles.headerArrow}>{collapsed ? '▶' : '▼'}</Text>
      </TouchableOpacity>
      {!collapsed && (
        <ScrollView
          ref={scrollRef}
          style={styles.messages}
          contentContainerStyle={styles.messagesContent}
          onContentSizeChange={handleContentSizeChange}
          onScroll={handleScroll}
          scrollEventThrottle={16}
        >
          <View style={styles.welcomeLine}>
            <Text style={styles.welcomeText}>弹幕将以聊天形式展示</Text>
          </View>
          {messages.map((m) => (
            <View key={m.key} style={[styles.line, { opacity: m.opacity ?? 1 }]}> 
              <Text style={[styles.text, { color: m.color }]}>{m.text}</Text>
            </View>
          ))}
        </ScrollView>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginHorizontal: 16,
    marginTop: 12,
    marginBottom: 8,
    borderRadius: 8,
    backgroundColor: '#18181b',
    borderWidth: 1,
    borderColor: '#2f2f35',
    overflow: 'hidden',
  },
  header: {
    height: 32,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#2f2f35',
    backgroundColor: '#0e0e10',
  },
  headerText: {
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    color: colors.textPrimary,
  },
  headerArrow: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  messages: {
    height: 220,
  },
  messagesContent: {
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  welcomeLine: {
    marginBottom: 6,
  },
  welcomeText: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  line: {
    marginBottom: 4,
  },
  text: {
    color: colors.textPrimary,
    fontSize: 12,
  },
});
