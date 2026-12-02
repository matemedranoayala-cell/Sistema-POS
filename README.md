USUARIOS PREGUARDADOS
Superadmin=     admin
                                             
                                              
  PASSWORD DE TODOS LOS USERS:      admin123
  Usuario admin puede crear couchs

## Desarrollo local

La copia local usa una instancia aislada de PostgreSQL 17 en `127.0.0.1:5434`, restaurada desde `base_de_datos/backup13_10.sql`. Las credenciales se guardan en `.env` en la raiz y no se suben a Git.

Para iniciar la base despues de reiniciar Windows, en PowerShell ejecuta:

```powershell
& 'C:\Program Files\PostgreSQL\17\bin\pg_ctl.exe' -D "$env:LOCALAPPDATA\SistemaPOS\PostgreSQL17\data" -l "$env:LOCALAPPDATA\SistemaPOS\PostgreSQL17\server.log" -o "-h 127.0.0.1 -p 5434" start
```

Luego, desde `backend`, inicia la API con `python manage.py runserver 127.0.0.1:8000`; el frontend se sirve en `http://127.0.0.1:4200/`.
