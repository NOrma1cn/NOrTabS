import React, { useState, useRef, useEffect, useMemo, type ReactNode } from 'react';
import { View, StyleSheet } from 'react-native';

interface KeepAliveProps {
  children: ReactNode;
  activeKey: string;
  maxCache?: number;
}

interface CacheItem {
  key: string;
  node: ReactNode;
  ref: React.RefObject<View | null>;
}

export function KeepAlive({ children, activeKey, maxCache = 5 }: KeepAliveProps) {
  const [cache] = useState<Map<string, CacheItem>>(new Map());
  const containerRef = useRef<View>(null);

  const childArray = React.Children.toArray(children);

  useEffect(() => {
    childArray.forEach((child) => {
      if (React.isValidElement(child)) {
        const key = child.key ?? String(childArray.indexOf(child));
        if (!cache.has(key)) {
          cache.set(key, {
            key,
            node: child,
            ref: React.createRef<View>(),
          });
        }
      }
    });

    const keys = Array.from(cache.keys());
    if (keys.length > maxCache) {
      const toRemove = keys.slice(0, keys.length - maxCache);
      toRemove.forEach((k) => cache.delete(k));
    }
  }, [childArray, cache, maxCache]);

  const activeCacheItem = cache.get(activeKey);

  const renderedChildren = useMemo(() => {
    return Array.from(cache.entries()).map(([key, item]) => {
      const isActive = key === activeKey;
      return (
        <View
          key={key}
          ref={item.ref as React.RefObject<View>}
          style={[
            styles.cacheItem,
            isActive ? styles.activeItem : styles.hiddenItem,
          ]}
          collapsable={false}
        >
          {item.node}
        </View>
      );
    });
  }, [cache, activeKey]);

  return (
    <View ref={containerRef} style={styles.container}>
      {renderedChildren}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    position: 'relative',
  },
  cacheItem: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  activeItem: {
    zIndex: 1,
  },
  hiddenItem: {
    zIndex: 0,
    opacity: 0,
  },
});

export function useKeepAliveChild<T extends View>(key: string) {
  const ref = useRef<T>(null);
  useEffect(() => {
    if (ref.current) {
      ref.current.setNativeProps({
        style: {
          position: 'absolute',
          top: 0,
          left: 0,
          opacity: 1,
        },
      });
    }
  }, []);
  return ref;
}
