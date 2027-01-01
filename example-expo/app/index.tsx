import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Stack } from 'expo-router';
import * as Codelloy from '@codelloy/react-native';
import { CODELLOY_KEY } from '../codelloy.local';

type Arrival = Codelloy.CodelloyLink & { at: string };

export default function Home() {
  const [links, setLinks] = useState<Arrival[]>([]);

  useEffect(
    () =>
      Codelloy.onLink((link) => {
        setLinks((old) => [
          { ...link, at: new Date().toLocaleTimeString() },
          ...old,
        ]);
      }),
    []
  );

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={styles.screen}
    >
      <Stack.Screen options={{ title: 'Codelloy Expo example' }} />
      <Text>
        {CODELLOY_KEY
          ? `installId: ${Codelloy.installId() ?? 'none'}`
          : 'Set the key in example-expo/codelloy.local.ts.'}
      </Text>
      {links.length === 0 && <Text>No link yet.</Text>}
      {links.map((link) => (
        <View key={link.id} style={styles.link}>
          <Text>{link.at}</Text>
          <Text>url: {link.url}</Text>
          <Text>shortUrl: {link.shortUrl}</Text>
          <Text>isDeferred: {String(link.isDeferred)}</Text>
          <Text>matchType: {link.matchType}</Text>
          <Text>confidence: {link.confidence}</Text>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { padding: 24, gap: 12 },
  link: { padding: 12, borderRadius: 8, backgroundColor: '#eef2f7', gap: 2 },
});
