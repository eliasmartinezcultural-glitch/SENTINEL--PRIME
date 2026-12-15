# Activación de SENTINEL PRIME

## Estado

El repositorio ya contiene la carta de misión, la arquitectura, el contexto territorial, una portada responsive y el primer workflow de auditoría. El workflow no puede acceder a todos los repositorios hasta que se configure una credencial externa.

## Paso necesario: credencial de solo lectura

En GitHub:

1. Abrir **Settings → Secrets and variables → Actions** en SENTINEL PRIME.
2. Crear el secret **SENTINEL_GITHUB_TOKEN**.
3. Preferencia: utilizar una GitHub App instalada únicamente en los repositorios que Sentinel debe supervisar, con permisos mínimos de lectura: Metadata y Contents.
4. Si se utiliza un fine-grained personal access token temporal, limitarlo a los repositorios propios seleccionados y conceder únicamente Metadata: read y Contents: read. No usar un token classic ni pegar credenciales en conversaciones, archivos o logs.
5. En **Actions**, comprobar que los workflows estén habilitados.
6. Abrir **Actions → Portfolio audit → Run workflow**.

El primer informe aparecerá como artefacto descargable de la ejecución. No hace falta instalar ni descargar software en la computadora para ejecutar el proceso; el trabajo corre en runners alojados por GitHub.

## Qué no hace todavía

- No modifica repositorios supervisados.
- No publica cambios ni crea pull requests.
- No ejecuta una auditoría funcional completa de cada web.
- No confirma que GitHub Pages esté habilitado para SENTINEL PRIME.
- No usa todavía un modelo de IA ni consume presupuesto de API.

## Activación de la siguiente etapa

Antes de habilitar generación de código se implementarán:
- Perfiles de proyecto y reglas específicas por repositorio.
- Detección de stack y comandos de prueba.
- Ejecución aislada de builds y pruebas.
- Comparación con una línea base estable.
- Generación de ramas y pull requests con evidencia.
- Límites de cambios, tiempo y presupuesto.
- Bloqueo de cambios destructivos o de alto impacto.

El secreto de IA (por ejemplo, OPENAI_API_KEY) se añadirá solo cuando esa etapa esté implementada y revisada. No se necesita para el inventario inicial.
