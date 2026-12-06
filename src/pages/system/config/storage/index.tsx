/**
 * 深链落点：/system/config?tab=storage（sys_menu 隐藏菜单直达）。
 */
import { history } from '@umijs/max';
import { useEffect } from 'react';

const StorageConfigRedirect: React.FC = () => {
  useEffect(() => {
    history.replace('/system/config?tab=storage');
  }, []);
  return null;
};

export default StorageConfigRedirect;
