import { Avatar as PaperAvatar, useTheme } from '@mkljczk/react-native-paper';
import { UserIcon } from 'phosphor-react-native/src/icons/User';
import React from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';

import { StillImage } from '../still-image';
import { iconHelper } from '../ui/icon';

interface IAvatar {
  recyclingKey?: string;
  default?: boolean;
  src?: string;
  staticSrc?: string;
  description?: string;
  label?: string;
  isCat?: boolean;
  size: number;
  style?: StyleProp<ViewStyle>;
}

interface IAvatarCatEarsWrapper {
  children: React.JSX.Element;
  size: number;
}

const Avatar: React.FC<IAvatar> = ({
  recyclingKey,
  default: defaultAvatar,
  src,
  staticSrc,
  description,
  label,
  size,
  style,
}) => {
  if (!src && !label) {
    return <PaperAvatar.Icon size={size} icon={iconHelper(UserIcon)} style={style} />;
  }

  if ((!src || defaultAvatar) && label) {
    return <PaperAvatar.Text size={size} label={label.slice(0, 2)} style={style} aria-hidden />;
  }

  const image = (
    <StillImage
      src={src!}
      staticSrc={staticSrc}
      accessibilityLabel={description}
      style={{
        height: size,
        width: size,
        borderRadius: size / 2,
      }}
      contentFit='contain'
      recyclingKey={`avatar-${recyclingKey}`}
      aria-hidden={!description}
    />
  );

  if (style) {
    return <View style={style}>{image}</View>;
  }

  return image;
};

const AvatarCatEar: React.FC<{ size: number; side: 'left' | 'right' }> = ({ size, side }) => {
  const { colors } = useTheme();
  const earSize = size * 0.5;

  return (
    <View
      accessibilityElementsHidden
      style={{
        position: 'absolute',
        top: -earSize * 0.2,
        [side]: earSize * 0.05,
        width: earSize,
        height: earSize,
        borderRadius: earSize / 2,
        [side === 'left' ? 'borderTopLeftRadius' : 'borderTopRightRadius']: earSize * 0.15,
        borderWidth: Math.max(2, size / 20),
        borderColor: colors.surfaceContainer,
        backgroundColor: colors.primaryContainer,
        transform: [{ rotate: side === 'left' ? '15deg' : '-15deg' }],
      }}
    />
  );
};

const AvatarCatEarsWrapper: React.FC<IAvatarCatEarsWrapper> = ({ size, children }) => (
  <View style={{ position: 'relative', width: size, height: size }}>
    <AvatarCatEar size={size} side='left' />
    <AvatarCatEar size={size} side='right' />
    {children}
  </View>
);

const AvatarContainer: React.FC<IAvatar> = (props) => {
  const avatar = <Avatar {...props} />;

  if (props.isCat) return <AvatarCatEarsWrapper size={props.size}>{avatar}</AvatarCatEarsWrapper>;

  return avatar;
};

export { AvatarContainer as Avatar };
