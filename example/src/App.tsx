import { useEffect, useState } from 'react';
import { Linking, ScrollView, StyleSheet, Text, View } from 'react-native';
import * as Codelloy from '@codelloy/react-native';
import { CODELLOY_KEY } from '../codelloy.local';

type Arrival = Codelloy.CodelloyLink & { at: string };

export default function App() {
  const [links, setLinks] = useState<Arrival[]>([]);
  const [schemeUrl, setSchemeUrl] = useState<string>();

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

  // onLink does not get the links of your own URL scheme. Linking does.
  useEffect(() => {
    const open = (url: string | null) => {
      if (url?.startsWith('codelloyexample://')) setSchemeUrl(url);
    };
    void Linking.getInitialURL().then(open);
    const subscription = Linking.addEventListener('url', ({ url }) => {
      open(url);
    });
    return () => {
      subscription.remove();
    };
  }, []);

  return (
    <ScrollView contentContainerStyle={styles.screen}>
      <Text style={styles.title}>Codelloy example</Text>
      <Text>
        {CODELLOY_KEY
          ? `installId: ${Codelloy.installId() ?? 'none'}`
          : 'Set the key in example/codelloy.local.ts.'}
      </Text>
      {schemeUrl && <Text>Own URL scheme: {schemeUrl}</Text>}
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
  screen: { padding: 24, paddingTop: 72, gap: 12 },
  title: { fontSize: 22, fontWeight: '600' },
  link: { padding: 12, borderRadius: 8, backgroundColor: '#eef2f7', gap: 2 },
});
