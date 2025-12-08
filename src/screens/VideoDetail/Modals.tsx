import React from 'react';
import { Modal, View, Text, StyleSheet, ScrollView, Pressable } from 'react-native';
import { colors } from '../../theme/colors';

interface InfoModalProps {
  visible: boolean;
  desc: string;
  onClose: () => void;
}

export const InfoModal: React.FC<InfoModalProps> = ({ visible, desc, onClose }) => {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.content}>
          <Text style={styles.modalTitle}>简介</Text>
          {desc ? (
            <ScrollView style={styles.scroll}>
              <Text style={styles.modalText}>{desc}</Text>
            </ScrollView>
          ) : (
            <Text style={styles.modalText}>暂无简介</Text>
          )}
          <Pressable style={styles.closeButton} onPress={onClose}>
            <Text style={styles.closeText}>关闭</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
};

interface CommentsModalProps {
  visible: boolean;
  onClose: () => void;
}

export const CommentsModal: React.FC<CommentsModalProps> = ({ visible, onClose }) => {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.content}>
          <Text style={styles.modalTitle}>评论</Text>
          <ScrollView style={styles.scroll}>
            <Text style={styles.modalText}>评论功能开发中...</Text>
          </ScrollView>
          <Pressable style={styles.closeButton} onPress={onClose}>
            <Text style={styles.closeText}>关闭</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  content: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: 20,
    maxHeight: '80%',
    width: '100%',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: colors.textPrimary,
    marginBottom: 16,
  },
  scroll: {
    maxHeight: 300,
    marginBottom: 16,
  },
  modalText: {
    fontSize: 14,
    color: colors.textPrimary,
    lineHeight: 20,
  },
  closeButton: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    backgroundColor: colors.accent,
    borderRadius: 6,
    alignItems: 'center',
  },
  closeText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#fff',
  },
});
