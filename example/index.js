import { AppRegistry } from 'react-native';
import * as Codelloy from '@codelloy/react-native';
import { CODELLOY_KEY } from './codelloy.local';
import App from './src/App';
import { name as appName } from './app.json';

if (CODELLOY_KEY) {
  Codelloy.init({ key: CODELLOY_KEY, debug: __DEV__ });
}

AppRegistry.registerComponent(appName, () => App);
