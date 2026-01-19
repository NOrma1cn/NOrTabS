import React from 'react';
import { View } from 'react-native';
import type { ThemeColors } from '../../../theme/ThemeContext';
import AccountHome from '../../AccountHome';

type Props = {
  colors: ThemeColors;
};

// 账户中心面板：复用原账户首页内容
export const AccountPanel: React.FC<Props> = (_props) => {
  return (
    <View style={{ flex: 1 }}>
      <AccountHome />
    </View>
  );
};
