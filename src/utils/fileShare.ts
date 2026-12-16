import { Capacitor } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

function uint8ArrayToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

/**
 * Guarda un archivo binario (ej. .xlsx) en el dispositivo y abre el menú Compartir.
 * En navegador web hace descarga directa.
 */
export async function saveAndShareBinaryFile(
  fileName: string,
  data: Uint8Array,
  mimeType: string,
  shareTitle: string
): Promise<void> {
  if (!Capacitor.isNativePlatform()) {
    const arrayBuffer = data.buffer.slice(
      data.byteOffset,
      data.byteOffset + data.byteLength
    ) as ArrayBuffer;
    const blob = new Blob([arrayBuffer], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    return;
  }

  const base64Data = uint8ArrayToBase64(data);
  await Filesystem.writeFile({
    path: fileName,
    data: base64Data,
    directory: Directory.Cache,
  });

  const { uri } = await Filesystem.getUri({
    path: fileName,
    directory: Directory.Cache,
  });

  await Share.share({
    title: shareTitle,
    text: shareTitle,
    url: uri,
    dialogTitle: 'Compartir archivo',
  });
}

/**
 * Guarda un archivo de texto (ej. copia de seguridad .json) y lo comparte.
 */
export async function saveAndShareTextFile(
  fileName: string,
  textContent: string,
  mimeType: string,
  shareTitle: string
): Promise<void> {
  if (!Capacitor.isNativePlatform()) {
    const blob = new Blob([textContent], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    return;
  }

  await Filesystem.writeFile({
    path: fileName,
    data: textContent,
    directory: Directory.Cache,
    encoding: Encoding.UTF8,
  });

  const { uri } = await Filesystem.getUri({
    path: fileName,
    directory: Directory.Cache,
  });

  await Share.share({
    title: shareTitle,
    text: shareTitle,
    url: uri,
    dialogTitle: 'Guardar o compartir copia de seguridad',
  });
}
