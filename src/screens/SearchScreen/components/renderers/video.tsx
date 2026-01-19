import React from 'react';
import VideoListItem from '../../../../components/search/VideoListItem';

export const VideoRenderer: React.FC<{ video: any; onPress: (video: any) => void }> = ({ video, onPress }) => {
  return <VideoListItem video={video} onPress={onPress} />;
};
