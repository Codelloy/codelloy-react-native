import { Stack, useLocalSearchParams } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

// codelloyexpo://product/42 opens this screen.
export default function Product() {
  const { id } = useLocalSearchParams<{ id: string }>();

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ title: 'Product', headerTransparent: false }} />
      <Text>Product {id}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { padding: 24 },
});
