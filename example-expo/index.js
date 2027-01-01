import * as Codelloy from '@codelloy/react-native';
import { CODELLOY_KEY } from './codelloy.local';
import 'expo-router/entry';

if (CODELLOY_KEY) {
  Codelloy.init({ key: CODELLOY_KEY, debug: __DEV__ });
}
