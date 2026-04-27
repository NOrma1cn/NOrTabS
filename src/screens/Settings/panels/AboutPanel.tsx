import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { PanelProps } from '../types';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, { 
  FadeInDown, 
  FadeInUp,
  ZoomIn
} from 'react-native-reanimated';
import { BlurView } from 'expo-blur';

interface AboutPanelProps extends PanelProps {
  colors: any;
}

const AtomCard = ({ 
  children, 
  style, 
  delay = 0, 
  gradientColors,
  onPress
}: { 
  children: React.ReactNode; 
  style?: any; 
  delay?: number;
  gradientColors?: readonly [string, string, ...string[]];
  onPress?: () => void;
}) => {
  const Content = (
    <Animated.View 
      entering={FadeInDown.delay(delay).duration(500)}
      style={[styles.atomCardContainer, style]}
    >
      {gradientColors ? (
        <LinearGradient
          colors={gradientColors}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.atomGradient}
        >
          {children}
        </LinearGradient>
      ) : (
        <View style={styles.atomContent}>
          {children}
        </View>
      )}
    </Animated.View>
  );

  if (onPress) {
    return (
      <Pressable onPress={onPress} style={({ pressed }) => [
        { transform: [{ scale: pressed ? 0.98 : 1 }] }
      ]}>
        {Content}
      </Pressable>
    );
  }
  return Content;
};

export function AboutPanel({ colors }: AboutPanelProps) {
  const gap = 16;
  const innerGap = 12;

  const handleLink = (url: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    // Linking.openURL(url).catch(() => {});
  };

  const handleUpdateCheck = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  };

  return (
    <View style={styles.container}>
      <View style={styles.masonryContainer}>
        
        {/* Left Column (Main Visuals) */}
        <View style={[styles.column, { flex: 1.6 }]}>
          {/* Hero Atom */}
          <AtomCard 
            delay={0}
            gradientColors={['#4e9cff', '#2d6cdf']}
            style={[styles.heroCard, { height: 260 }]}
            onPress={() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)}
          >
            <View style={styles.heroPattern}>
               <Ionicons name="logo-youtube" size={200} color="rgba(255,255,255,0.08)" style={{ position: 'absolute', right: -40, bottom: -50, transform: [{ rotate: '-15deg' }] }} />
            </View>
            <View style={styles.heroContent}>
              <View style={styles.heroIconBadge}>
                <Ionicons name="logo-youtube" size={48} color="#4e9cff" />
              </View>
              <View>
                <Text style={styles.heroTitle}>NOrTabS</Text>
                <Text style={styles.heroSubtitle}>Tablet Optimized Client</Text>
              </View>
            </View>
            <View style={styles.heroFooter}>
               <Text style={styles.buildText}>Designed for Landscape</Text>
            </View>
          </AtomCard>

          {/* Nested Tech Grid (RN + Expo) */}
          <View style={{ flexDirection: 'row', gap: innerGap }}>
            <AtomCard 
              delay={200} 
              style={{ flex: 1, height: 110, backgroundColor: colors.surface }}
            >
              <View style={styles.compactRow}>
                <View style={[styles.iconCircleSmall, { backgroundColor: 'rgba(97, 218, 251, 0.15)' }]}>
                  <Ionicons name="code-slash" size={20} color="#61dafb" />
                </View>
                <View>
                  <Text style={[styles.gridTitleSmall, { color: colors.textPrimary }]}>React Native</Text>
                  <Text style={[styles.gridValueSmall, { color: colors.textSecondary }]}>0.81.5</Text>
                </View>
              </View>
            </AtomCard>

            <AtomCard 
              delay={300} 
              style={{ flex: 1, height: 110, backgroundColor: colors.surface }}
            >
               <View style={styles.compactRow}>
                <View style={[styles.iconCircleSmall, { backgroundColor: 'rgba(255, 255, 255, 0.1)' }]}>
                  <Ionicons name="cube" size={20} color="#fff" />
                </View>
                <View>
                  <Text style={[styles.gridTitleSmall, { color: colors.textPrimary }]}>Expo</Text>
                  <Text style={[styles.gridValueSmall, { color: colors.textSecondary }]}>SDK 54</Text>
                </View>
              </View>
            </AtomCard>
          </View>

          {/* Story Card */}
          <AtomCard 
            delay={500}
            style={[styles.descCard, { backgroundColor: colors.surface, flex: 1 }]}
          >
            <Text style={[styles.descTitle, { color: colors.textPrimary }]}>The Story</Text>
            <Text style={[styles.descText, { color: colors.textSecondary }]}>
              NOrTabS was born from a simple need: a truly native, fluid Bilibili experience for Android tablets.
              Inspired by modern "Bento" design principles, every interaction is crafted to be delightful.
            </Text>
            <View style={styles.spacer} />
            <View style={styles.contributorRow}>
               <Ionicons name="heart" size={16} color="#ff4d4f" style={{ marginRight: 6 }} />
               <Text style={[styles.footerText, { color: colors.textSecondary }]}>Built with passion by the NOrTabS Team</Text>
            </View>
          </AtomCard>
        </View>

        {/* Right Column (Functional Stack) */}
        <View style={[styles.column, { flex: 1 }]}>
          
          {/* Version */}
          <AtomCard 
             delay={100}
             style={{ height: 110, backgroundColor: colors.surface }}
           >
             <View style={styles.cardHeader}>
               <Text style={[styles.cardLabel, { color: colors.textSecondary }]}>Version</Text>
               <Ionicons name="git-branch-outline" size={16} color={colors.textSecondary} />
             </View>
             <Text style={[styles.bigStat, { color: colors.textPrimary }]}>1.0.0</Text>
             <Text style={[styles.statSub, { color: colors.accent }]}>Beta Channel</Text>
           </AtomCard>

           {/* Update Action */}
           <AtomCard 
             delay={200}
             gradientColors={['rgba(52, 199, 89, 0.15)', 'rgba(52, 199, 89, 0.05)']}
             style={{ height: 80, borderWidth: 1, borderColor: 'rgba(52, 199, 89, 0.2)', justifyContent: 'center' }}
             onPress={handleUpdateCheck}
           >
             <View style={[styles.centerContent, { flexDirection: 'row' }]}>
               <Ionicons name="cloud-download-outline" size={24} color="#34c759" />
               <Text style={[styles.actionText, { color: "#34c759" }]}>Check Update</Text>
             </View>
           </AtomCard>

           {/* Platform */}
           <AtomCard 
            delay={400} 
            style={{ height: 80, backgroundColor: colors.surface, justifyContent: 'center' }}
          >
            <View style={[styles.centerContent, { flexDirection: 'row' }]}>
               <Ionicons name="logo-android" size={24} color="#3DDC84" style={{ marginRight: 8 }} />
               <View>
                 <Text style={[styles.gridTitleSmall, { color: colors.textPrimary }]}>Platform</Text>
                 <Text style={[styles.gridValueSmall, { color: colors.textSecondary, fontSize: 12 }]}>Android 8.0+</Text>
               </View>
            </View>
          </AtomCard>

           {/* Links & Community */}
           <AtomCard 
             delay={600}
             style={{ flex: 1, minHeight: 140, backgroundColor: colors.surface }}
           >
              <View style={styles.linkList}>
                <Pressable onPress={() => handleLink('#')} style={styles.linkItem}>
                  <View style={[styles.iconSmall, { backgroundColor: 'rgba(255, 193, 7, 0.15)' }]}>
                     <Ionicons name="ribbon" size={18} color="#FFC107" />
                  </View>
                  <View style={{ flex: 1 }}>
                     <Text style={[styles.linkTitle, { color: colors.textPrimary }]}>MIT License</Text>
                  </View>
                </Pressable>
                
                <View style={[styles.divider, { backgroundColor: colors.borderSoft, marginVertical: 12 }]} />

                <Pressable onPress={() => handleLink('https://github.com')} style={styles.linkItem}>
                  <View style={[styles.iconSmall, { backgroundColor: 'rgba(255, 255, 255, 0.1)' }]}>
                     <Ionicons name="logo-github" size={18} color="#fff" />
                  </View>
                   <View style={{ flex: 1 }}>
                     <Text style={[styles.linkTitle, { color: colors.textPrimary }]}>GitHub Source</Text>
                  </View>
                  <Ionicons name="arrow-forward" size={16} color={colors.textSecondary} />
                </Pressable>

                <View style={[styles.divider, { backgroundColor: colors.borderSoft, marginVertical: 12 }]} />

                <Pressable onPress={() => handleLink('#issues')} style={styles.linkItem}>
                  <View style={[styles.iconSmall, { backgroundColor: 'rgba(255, 77, 79, 0.15)' }]}>
                     <Ionicons name="bug" size={18} color="#ff4d4f" />
                  </View>
                   <View style={{ flex: 1 }}>
                     <Text style={[styles.linkTitle, { color: colors.textPrimary }]}>Bug Report</Text>
                  </View>
                  <Ionicons name="arrow-forward" size={16} color={colors.textSecondary} />
                </Pressable>

                <View style={[styles.divider, { backgroundColor: colors.borderSoft, marginVertical: 12 }]} />

                <Pressable onPress={() => handleLink('#feature')} style={styles.linkItem}>
                  <View style={[styles.iconSmall, { backgroundColor: 'rgba(255, 193, 7, 0.15)' }]}>
                     <Ionicons name="bulb" size={18} color="#FFC107" />
                  </View>
                   <View style={{ flex: 1 }}>
                     <Text style={[styles.linkTitle, { color: colors.textPrimary }]}>Feature Request</Text>
                  </View>
                  <Ionicons name="arrow-forward" size={16} color={colors.textSecondary} />
                </Pressable>

                <View style={[styles.divider, { backgroundColor: colors.borderSoft, marginVertical: 12 }]} />

                <Pressable onPress={() => handleLink('#chat')} style={styles.linkItem}>
                  <View style={[styles.iconSmall, { backgroundColor: 'rgba(78, 156, 255, 0.15)' }]}>
                     <Ionicons name="chatbubbles" size={18} color="#4e9cff" />
                  </View>
                   <View style={{ flex: 1 }}>
                     <Text style={[styles.linkTitle, { color: colors.textPrimary }]}>Community Chat</Text>
                  </View>
                  <Ionicons name="arrow-forward" size={16} color={colors.textSecondary} />
                </Pressable>
              </View>
           </AtomCard>

        </View>
      </View>

      {/* Bottom Section: Roadmap */}
      <View style={{ marginTop: gap }}>
        
        {/* Roadmap Atom */}
        <AtomCard 
          delay={600}
          style={[styles.roadmapCard, { backgroundColor: colors.surface }]}
        >
          <View style={styles.cardHeader}>
             <View style={{ flexDirection: 'row', alignItems: 'center' }}>
               <Ionicons name="map-outline" size={18} color={colors.accent} style={{ marginRight: 8 }} />
               <Text style={[styles.cardLabel, { color: colors.textSecondary }]}>Roadmap</Text>
             </View>
             <Text style={[styles.statSub, { fontSize: 11, color: colors.textSecondary }]}>2025 Q1</Text>
          </View>
          
          <View style={styles.timelineContainer}>
             {/* Step 1 */}
             <View style={styles.timelineItem}>
                <View style={[styles.timelineDot, { backgroundColor: colors.accent }]} />
                <Text style={[styles.timelineTitle, { color: colors.textPrimary }]}>Beta</Text>
                <Text style={[styles.timelineDesc, { color: colors.textSecondary }]}>Public Release</Text>
             </View>
             <View style={[styles.timelineLine, { backgroundColor: colors.borderSoft }]} />
             
             {/* Step 2 */}
             <View style={styles.timelineItem}>
                <View style={[styles.timelineDot, { backgroundColor: colors.textSecondary, opacity: 0.5 }]} />
                <Text style={[styles.timelineTitle, { color: colors.textPrimary }]}>Optimization</Text>
                <Text style={[styles.timelineDesc, { color: colors.textSecondary }]}>60FPS UI</Text>
             </View>
             <View style={[styles.timelineLine, { backgroundColor: colors.borderSoft }]} />

             {/* Step 3 */}
             <View style={styles.timelineItem}>
                <View style={[styles.timelineDot, { backgroundColor: colors.textSecondary, opacity: 0.3 }]} />
                <Text style={[styles.timelineTitle, { color: colors.textPrimary }]}>Features</Text>
                <Text style={[styles.timelineDesc, { color: colors.textSecondary }]}>DLNA / Casting</Text>
             </View>
          </View>
        </AtomCard>

      </View>

      {/* Disclaimer Footer */}
      <Animated.View 
        entering={FadeInDown.delay(800).duration(500)}
        style={styles.disclaimerContainer}
      >
        <Text style={[styles.disclaimerText, { color: colors.textSecondary }]}>
          免责声明：本应用仅供学习和研究使用。使用本应用产生的任何后果由用户自行承担。
          本应用与哔哩哔哩（bilibili）不存在任何形式的关联、代言或合作关系。
        </Text>
      </Animated.View>
      
      <View style={{ height: 40 }} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
  },
  masonryContainer: {
    flexDirection: 'row',
    gap: 16,
    width: '100%',
  },
  column: {
    gap: 12,
  },
  disclaimerContainer: {
    marginTop: 32,
    paddingHorizontal: 12,
  },
  disclaimerText: {
    fontSize: 11,
    textAlign: 'center',
    opacity: 0.5,
    lineHeight: 16,
  },
  atomCardContainer: {
    borderRadius: 24,
    overflow: 'hidden',
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 5,
  },
  atomGradient: {
    flex: 1,
    padding: 24,
  },
  atomContent: {
    flex: 1,
    padding: 20,
    justifyContent: 'center',
  },
  // Hero
  heroCard: {
    width: '100%',
  },
  heroPattern: {
    ...StyleSheet.absoluteFillObject,
    overflow: 'hidden',
  },
  heroContent: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 'auto',
    marginTop: 12,
  },
  heroIconBadge: {
    width: 80,
    height: 80,
    borderRadius: 24,
    backgroundColor: '#fff',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
  },
  heroTitle: {
    fontSize: 36,
    fontWeight: '800',
    color: '#fff',
    letterSpacing: 0.5,
  },
  heroSubtitle: {
    fontSize: 16,
    color: 'rgba(255,255,255,0.9)',
    marginTop: 4,
    fontWeight: '500',
  },
  heroFooter: {
    flexDirection: 'row',
    justifyContent: 'flex-start',
    alignItems: 'flex-end',
  },
  buildText: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: 13,
    fontFamily: 'monospace',
    backgroundColor: 'rgba(0,0,0,0.1)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  // Compact Cards
  compactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    height: '100%',
  },
  iconCircleSmall: {
    width: 40,
    height: 40,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  gridTitleSmall: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 2,
  },
  gridValueSmall: {
    fontSize: 12,
  },
  // Cards
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  cardLabel: {
    fontSize: 13,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  bigStat: {
    fontSize: 32,
    fontWeight: '700',
    letterSpacing: -1,
  },
  statSub: {
    fontSize: 13,
    fontWeight: '600',
    marginTop: 2,
  },
  centerContent: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  actionText: {
    fontSize: 15,
    fontWeight: '600',
  },
  // Description
  descCard: {
    padding: 24,
  },
  descTitle: {
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 12,
  },
  descText: {
    fontSize: 15,
    lineHeight: 24,
    opacity: 0.8,
  },
  spacer: {
    flex: 1,
    minHeight: 16,
  },
  contributorRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  footerText: {
    fontSize: 13,
    fontWeight: '500',
  },
  // Links
  linkList: {
    justifyContent: 'center',
    height: '100%',
  },
  linkItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  divider: {
    height: 1,
    width: '100%',
  },
  iconSmall: {
    width: 32,
    height: 32,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  linkTitle: {
    fontSize: 14,
    fontWeight: '600',
  },
  // Roadmap
  roadmapCard: {
    width: '100%',
    padding: 24,
  },
  timelineContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 16,
    justifyContent: 'space-between',
  },
  timelineItem: {
    alignItems: 'center',
    zIndex: 1,
  },
  timelineDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    marginBottom: 8,
  },
  timelineLine: {
    flex: 1,
    height: 2,
    marginHorizontal: -12,
    marginBottom: 28, // Adjust to align with dots roughly or just use absolute positioning
    zIndex: 0,
    opacity: 0.3,
  },
  timelineTitle: {
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 2,
  },
  timelineDesc: {
    fontSize: 11,
    opacity: 0.7,
  },
});
