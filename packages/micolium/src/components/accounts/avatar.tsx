import { Avatar as PaperAvatar } from '@mkljczk/react-native-paper';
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
  size: number;
  style?: StyleProp<ViewStyle>;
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
    return <PaperAvatar.Text size={80} label={label.slice(0, 2)} style={style} aria-hidden />;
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

export { Avatar };
