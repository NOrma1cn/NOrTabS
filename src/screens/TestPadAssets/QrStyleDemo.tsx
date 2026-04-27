import React, { useMemo } from 'react';
import { View, Text, StyleSheet, Dimensions } from 'react-native';
import { Canvas, Rect, Circle, Group, LinearGradient, vec, RoundedRect, Paint, ColorMatrix, Blur } from '@shopify/react-native-skia';
import qrcode from 'qrcode-generator';

const SCREEN_WIDTH = Dimensions.get('window').width;
const CARD_WIDTH = (SCREEN_WIDTH - 60) / 2; // 2 columns
const QR_SIZE = 140;

// --- UTILS ---
const generateMatrix = (data: string) => {
  const qr = qrcode(0, 'M'); 
  qr.addData(data);
  qr.make();
  const count = qr.getModuleCount();
  const matrix: boolean[][] = [];
  for (let r = 0; r < count; r++) {
    const row: boolean[] = [];
    for (let c = 0; c < count; c++) {
      row.push(qr.isDark(r, c));
    }
    matrix.push(row);
  }
  return { matrix, count };
};

const THEME = {
  pink: '#FB7299',
  blue: '#00AEEC',
  liquidStart: '#4ADE80',
  liquidEnd: '#2DD4BF',
};

// --- RENDERERS ---

const DotMatrixQR = ({ matrix }: { matrix: boolean[][] }) => {
  const count = matrix.length;
  const cellSize = QR_SIZE / count;

  return (
    <Group>
       {/* Paint is required; a bare <LinearGradient /> inside <Group> won't affect children. */}
       <Paint>
         <LinearGradient
           start={vec(0, 0)}
           end={vec(QR_SIZE, QR_SIZE)}
           colors={[THEME.pink, THEME.blue]}
         />
       </Paint>
       {matrix.map((row, r) => 
         row.map((isDark, c) => {
           if (!isDark) return null;
           
           // Markers: Solid blocks
           const isTL = r < 7 && c < 7;
           const isTR = r < 7 && c >= count - 7;
           const isBL = r >= count - 7 && c < 7;
           
           if (isTL || isTR || isBL) {
             return (
               <RoundedRect 
                 key={`${r}-${c}`} 
                 x={c * cellSize} 
                 y={r * cellSize} 
                 width={cellSize} 
                 height={cellSize} 
                 r={2} // Slight rounding
               />
             );
           }

           // Data dots: Increased radius to 0.42 (was 0.35)
           return (
             <Circle
               key={`${r}-${c}`}
               cx={c * cellSize + cellSize / 2}
               cy={r * cellSize + cellSize / 2}
               r={cellSize * 0.42} 
             />
           );
         })
       )}
    </Group>
  );
};

const LiquidQR = ({ matrix }: { matrix: boolean[][] }) => {
  const count = matrix.length;
  const cellSize = QR_SIZE / count;
  
  // Match CSS-like filter params: blur(2px) contrast(50)
  const blurRadius = 2;

  // Threshold Matrix (contrast on alpha to get the "gooey" look)
  // Contrast formula: (a - 0.5) * c + 0.5 => a*c + (0.5 - 0.5*c)
  // For c=50 => bias = -24.5
  const gooeyMatrix = [
    1, 0, 0, 0, 0,
    0, 1, 0, 0, 0,
    0, 0, 1, 0, 0,
    0, 0, 0, 50, -24.5
  ];

  return (
    <Group 
      layer={
        <Paint>
          {/* Blur = imageFilter; ColorMatrix = colorFilter. Keep them as siblings (no nesting). */}
          <Blur blur={blurRadius} mode="clamp" />
          <ColorMatrix matrix={gooeyMatrix} />
        </Paint>
      }
    >
      {/* Apply gradient paint to all blocks before the gooey layer filter is applied. */}
      <Paint>
        <LinearGradient
          start={vec(0, 0)}
          end={vec(QR_SIZE, QR_SIZE)}
          colors={[THEME.liquidStart, THEME.liquidEnd]} 
        />
      </Paint>
       
      {matrix.map((row, r) => 
         row.map((isDark, c) => {
           if (!isDark) return null;
           
           return (
             <Rect 
               key={`${r}-${c}`} 
               x={c * cellSize} 
               y={r * cellSize} 
               width={cellSize + 0.5} // Overlap slightly
               height={cellSize + 0.5} 
             />
           );
         })
       )}
    </Group>
  );
};

const RoundedBlockQR = ({ matrix }: { matrix: boolean[][] }) => {
  const count = matrix.length;
  const cellSize = QR_SIZE / count;
  const gap = cellSize * 0.1;
  const size = cellSize - gap;
  const cornerRadius = size * 0.35; // Squircle-ish

  return (
    <Group>
       {/* Paint is required; a bare <LinearGradient /> inside <Group> won't affect children. */}
       <Paint>
         <LinearGradient
           start={vec(0, 0)}
           end={vec(QR_SIZE, QR_SIZE)}
           colors={['#F3A034', '#FF6B6B']}
         />
       </Paint>
       {matrix.map((row, rowIdx) => 
         row.map((isDark, c) => {
           if (!isDark) return null;

           // Markers: Connected look
           const isTL = rowIdx < 7 && c < 7;
           const isTR = rowIdx < 7 && c >= count - 7;
           const isBL = rowIdx >= count - 7 && c < 7;
           
           // If marker, draw full cell (no gap) for solidity
           if (isTL || isTR || isBL) {
              return (
                <RoundedRect
                    key={`${rowIdx}-${c}`}
                    x={c * cellSize}
                    y={rowIdx * cellSize}
                    width={cellSize}
                    height={cellSize}
                    r={0}
                />
              )
           }

           // Data: Rounded Blocks (Squircles)
           return (
             <RoundedRect
               key={`${rowIdx}-${c}`}
               x={c * cellSize + gap/2}
               y={rowIdx * cellSize + gap/2}
               width={size}
               height={size}
               r={cornerRadius}
             />
           );
         })
       )}
    </Group>
  );
};

const StyleCard = ({ title, Renderer, data }: any) => {
    const { matrix } = useMemo(() => generateMatrix(data), [data]);
    
    return (
        <View style={styles.card}>
            <View style={styles.preview}>
                <Canvas style={{ width: QR_SIZE, height: QR_SIZE }}>
                    <Renderer matrix={matrix} />
                </Canvas>
            </View>
            <Text style={styles.cardTitle}>{title}</Text>
        </View>
    );
};

export default function QrStyleDemo() {
  return (
    <View style={styles.container}>
      <Text style={styles.header}>QR Stylization</Text>
      <Text style={styles.subHeader}>Skia-rendered generated codes</Text>
      
      <View style={styles.grid}>
          <StyleCard title="Cyber Dots" Renderer={DotMatrixQR} data="https://bilibili.com/dots" />
          <StyleCard title="Liquid Melt" Renderer={LiquidQR} data="https://bilibili.com/melt" />
          <StyleCard title="Rounded Block" Renderer={RoundedBlockQR} data="https://bilibili.com/rounded" />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 20,
    flex: 1,
  },
  header: {
    fontSize: 24,
    fontWeight: '900',
    color: '#FFF',
    marginBottom: 4,
  },
  subHeader: {
    fontSize: 14,
    color: '#888',
    marginBottom: 30,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 20,
  },
  card: {
    width: CARD_WIDTH,
    backgroundColor: '#18181B',
    borderRadius: 16,
    padding: 16,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#27272A',
  },
  preview: {
    width: QR_SIZE,
    height: QR_SIZE,
    backgroundColor: '#FFF', 
    borderRadius: 8,
    marginBottom: 16,
    overflow: 'hidden',
    padding: 10, // Quiet zone
    alignItems: 'center',
    justifyContent: 'center'
  },
  cardTitle: {
    color: '#EEE',
    fontSize: 14,
    fontWeight: 'bold',
  },
});
