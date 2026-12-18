import { UNSTABLE_LayoutRegionView } from '@react-navigation/native';
import React from 'react';
import { Platform } from 'react-native';

const CornerInset: React.FC =
  Platform.OS === 'ios'
    ? () => (
        <UNSTABLE_LayoutRegionView
          region='safeArea'
          cornerAdaptation='horizontal'
          edges={{ start: 'additive' }}
        />
      )
    : () => null;

CornerInset.displayName = 'Appbar.BackAction';

export { CornerInset };
