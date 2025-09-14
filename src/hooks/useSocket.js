import { useEffect, useState } from 'react';
import { io } from 'socket.io-client';

export const useSocket = (url) => {
  const [socket, setSocket] = useState(null);

  useEffect(() => {
    if (url) {
      const socketInstance = io(url);
      setSocket(socketInstance);
      return () => socketInstance.close();
    }
  }, [url]);

  return socket;
};