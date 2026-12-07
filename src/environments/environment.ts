// Cambia `apiUrl` según dónde pruebes la app:
//  - Navegador en tu PC (ionic serve, http://localhost:8100): http://localhost:3000/api/v1
//  - Emulador Android (Android Studio):  http://10.0.2.2:3000/api/v1   (10.0.2.2 = tu PC)
//  - Dispositivo Android físico:         http://<IP-LOCAL-DE-TU-PC>:3000/api/v1  (ej. http://192.168.1.15:3000/api/v1)
//    (mismo Wi-Fi; el backend debe escuchar en 0.0.0.0 y el firewall permitir el puerto 3000)
export const environment = {
  production: false,
  apiUrl: 'http://localhost:3000/api/v1',
};

