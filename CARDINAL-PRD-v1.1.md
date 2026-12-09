# CARDINAL
## Product Requirements Document (PRD)

**Versión:** 1.1  
**Estado:** Consolidación de requisitos y decisiones arquitectónicas  
**Tipo de producto:** Personal Intelligence & Execution System  
**Nombre del sistema:** CARDINAL  
**Filosofía:** *Find direction. Build with purpose.*

---

# 1. Resumen ejecutivo

CARDINAL es un sistema modular de inteligencia y ejecución asistida por agentes, diseñado para transformar objetivos y problemas complejos en resultados estructurados, verificables y orientados a un propósito.

No es simplemente un agente conversacional, una colección de prompts o un conjunto de Skills. Es un sistema que conecta perfiles especializados, conocimiento y memoria, planificación y orquestación, agentes especializados, Skills y principios operativos, herramientas externas, estado de ejecución y políticas de gobernanza.

Su arquitectura se fundamenta en un **Portable Core + Runtime Adapters**. El Core concentra las capacidades independientes del entorno de ejecución, mientras que los adaptadores permiten operar sobre distintos runtimes sin acoplar la lógica del sistema a uno específico.

CARDINAL contempla inicialmente dos perfiles independientes:

1. **Engineering Profile:** especializado en ingeniería de software.
2. **Founder Profile:** orientado al ámbito empresarial y emprendedor, todavía pendiente de definición.

Ambos perfiles compartirán el Core, pero mantendrán sus propios criterios, conocimientos, capacidades y mecanismos de trabajo. No se exige que lleguen a un consenso artificial cuando sus perspectivas difieran.

# 2. Visión y objetivos

## 2.1. Visión

Construir un sistema personal capaz de comprender contextos, estructurar problemas, seleccionar capacidades, coordinar agentes y producir resultados verificables, manteniendo el conocimiento y mejorando progresivamente sus propios mecanismos de trabajo.

## 2.2. Objetivos generales

- Convertir problemas ambiguos en objetivos y unidades de trabajo estructuradas.
- Incorporar perfiles especializados sin duplicar capacidades compartidas.
- Orquestar agentes dinámicamente según las necesidades del problema.
- Mantener memoria persistente y contextualizada.
- Separar el conocimiento del estado real de ejecución.
- Integrar herramientas externas mediante adaptadores.
- Verificar resultados mediante criterios y evidencias.
- Permitir evolución controlada de perfiles y Skills.
- Mantener independencia respecto a un proveedor o runtime concreto.

## 2.3. Principios de diseño

1. **Purpose-driven:** las capacidades se activan en función del objetivo, no por disponibilidad.
2. **Portable Core:** la lógica central no depende de un runtime.
3. **Modularidad:** cada componente tiene responsabilidades delimitadas.
4. **Context efficiency:** recuperar y proporcionar únicamente el contexto necesario.
5. **Evidence-based execution:** no declarar resultados sin evidencias.
6. **Controlled autonomy:** automatizar tareas reversibles y solicitar aprobación para decisiones relevantes.
7. **Progressive complexity:** introducir mecanismos avanzados cuando aporten valor.
8. **Separation of concerns:** distinguir conocimiento, planificación, ejecución, memoria y gobernanza.
9. **Continuous learning:** convertir experiencias verificadas en mejoras estructurales.
10. **Human direction:** el usuario mantiene el control sobre las decisiones importantes.

# 3. Alcance del producto

## 3.1. Alcance inicial

La visión general de CARDINAL contempla Core compartido, gestión de perfiles, orquestación dinámica, gestión de agentes, Skills y principios, registro de modelos, memoria, estado de ejecución, gobernanza, Engineering Profile, Spec Manager, Feature Map, Code Intelligence y Application Control.

**Prioridad de implementación actual:** el MVP se concentrará exclusivamente en Engineering Profile y en automatizar los flujos de trabajo de ingeniería de software. Founder Profile queda fuera del MVP y su diseño detallado se abordará posteriormente.

La decisión de implementación más reciente limita el primer runtime a **OpenCode**: CARDINAL se construirá como un plugin instalable directamente en OpenCode. Claude Code deja de formar parte del alcance de implementación del MVP, aunque la portabilidad pueda reconsiderarse en una etapa futura.

El plugin deberá incorporar o inicializar las Skills, los MCP de Engram y CodeGraph, el perfil/orquestador principal de CARDINAL y sus comandos propios. CodeGraph seguirá siendo opcional como herramienta externa; su integración no debe convertirse en una dependencia obligatoria para ejecutar CARDINAL.

## 3.2. Fuera del alcance del MVP

- Implementación de Founder Profile.
- Soporte de runtime para Claude Code.
- Dependencia obligatoria de CodeGraph.
- Implementación de un indexador de código propio que duplique CodeGraph.
- Automatización indiscriminada mediante múltiples agentes.
- Push automático de cambios a repositorios remotos.
- Modificación automática de reglas globales sin aprobación.
- Construcción de interfaces gráficas complejas como requisito inicial.
- Automatizaciones empresariales específicas de un sector o compañía.

## 3.3. Evolución prevista

CARDINAL deberá permitir incorporar nuevos perfiles, Skills, herramientas y adaptadores sin rediseñar el Core. La evolución no implica que todos los componentes estén activos simultáneamente.

# 4. Arquitectura general

## 4.1. Modelo arquitectónico

La arquitectura conceptual seguirá el modelo **Portable Core + Runtime Adapters**. Para el MVP, OpenCode será el único runtime implementado y el plugin será el punto de integración principal.

```text
                         CARDINAL
                             |
             +---------------+---------------+
             |                               |
       Engineering Profile              Shared Core
             |                               |
             +---------------+---------------+
                             |
                       Orchestration
                             |
                    Agents / Execution
                             |
             +---------------+----------------+
             |               |                |
           Skills          Memory        Execution State
             |               |                |
             +---------------+----------------+
                             |
                       OpenCode Plugin
                             |
                   OpenCode Runtime
```

El diagrama representa responsabilidades conceptuales, no una secuencia rígida de ejecución.

## 4.2. Core compartido

El Core deberá proporcionar las siguientes capacidades:

| Componente | Responsabilidad |
|---|---|
| Profile Management | Registrar, activar y resolver perfiles |
| Orchestration | Construir y coordinar grafos de ejecución |
| Agent Management | Resolver agentes y sus capacidades |
| Skill Management | Descubrir, activar y ejecutar Skills |
| Memory Management | Recuperar y gestionar conocimiento contextual |
| Model Registry | Registrar y seleccionar modelos |
| Execution State | Mantener el estado verificable de las ejecuciones |
| Policy Management | Aplicar permisos, aprobaciones y restricciones |

Los componentes compartidos no deben incorporar reglas particulares de Engineering o Founder.

## 4.3. Independencia del perfil

Engineering Profile define su propósito, dominio de conocimiento, instrucciones, agentes especializados, Skills, principios, criterios de decisión, mecanismos de validación y políticas específicas.

El Core ofrece infraestructura común, no una metodología obligatoria para todos los perfiles. Los perfiles pueden producir diagnósticos diferentes ante un mismo problema.

## 4.4. Portable Core

El Core no deberá depender directamente de comandos específicos de OpenCode, formatos internos de un único runtime, APIs exclusivas de un proveedor de modelos ni de un sistema particular de memoria. Las integraciones se realizarán mediante interfaces y adaptadores cuando corresponda.

## 4.5. OpenCode Plugin

El MVP se distribuirá como plugin de OpenCode. La instalación deberá dejar disponibles los componentes de CARDINAL necesarios para operar en un proyecto:

- Perfil principal de CARDINAL y su orquestador.
- Skills del Engineering Profile.
- Comandos propios del plugin.
- Configuración e integración MCP de Engram.
- Configuración e integración MCP de CodeGraph, cuando esté instalado/disponible.
- Mecanismos para inicializar CARDINAL en un proyecto.
- Mecanismos para inicializar/indexar el proyecto en CodeGraph cuando corresponda.

La instalación del plugin y la inicialización de un proyecto son operaciones distintas. La instalación prepara CARDINAL en OpenCode; la inicialización configura el contexto y los artefactos de CARDINAL dentro de un proyecto concreto.

El plugin deberá evitar asumir que CodeGraph está instalado. Deberá detectar su disponibilidad y ofrecer fallback mediante herramientas nativas del runtime.

## 4.6. Model Registry

El Model Registry mantendrá la configuración y disponibilidad de los modelos independientemente de las tareas concretas. Deberá permitir registrar modelos, definir capacidades, asociarlos con tipos de tareas y resolverlos según necesidades.

La capacidad NLP utilizada para interpretar o perfeccionar peticiones deberá configurarse independientemente del modelo encargado de ejecutar tareas.

# 5. Orchestration

## 5.1. Objetivo

El Orchestrator transforma una petición en un grafo de ejecución dinámico. No debe ejecutar una secuencia fija de agentes para todos los problemas.

## 5.2. Construcción del grafo

El Orchestrator deberá analizar objetivo solicitado, complejidad, ambigüedad, riesgos, dependencias, contexto disponible, capacidades necesarias, herramientas disponibles, restricciones del perfil y necesidad de intervención humana.

A partir de este análisis construirá un grafo de unidades de trabajo.

## 5.3. Unidad de trabajo

Cada unidad de trabajo deberá especificar:

- Objetivo.
- Contexto.
- Responsable.
- Dependencias.
- Entradas.
- Resultado esperado.
- Condición de finalización (*done predicate*).
- Evidencias requeridas.
- Restricciones aplicables.

Los agentes especializados deberán operar sobre unidades delimitadas y producir resultados estructurados.

## 5.4. Selección de agentes

El Orchestrator seleccionará agentes según sus capacidades y el problema concreto. No se utilizarán agentes adicionales si una única unidad de trabajo puede resolver el problema de forma fiable. El paralelismo será selectivo y estará condicionado por las dependencias.

## 5.5. Integración de resultados

El Orchestrator será responsable de consolidar resultados, detectar contradicciones, resolver dependencias, identificar resultados incompletos, gestionar errores, coordinar reintentos, solicitar aprobación cuando corresponda y verificar las condiciones de finalización.

Se establece un máximo inicial de tres intentos para resolver un problema mediante el mismo mecanismo antes de escalar, cambiar de estrategia o solicitar diagnóstico.

## 5.6. Recuperación

Las ejecuciones deberán poder recuperarse después de interrupciones. El estado persistido deberá permitir identificar unidades finalizadas, pendientes o fallidas, resultados producidos, evidencias existentes y operaciones externas completadas. La recuperación no deberá repetir operaciones externas a ciegas.

# 6. Gobernanza y autonomía

## 6.1. Política de aprobación

Se adopta una política **hybrid**. CARDINAL podrá avanzar automáticamente en tareas de bajo riesgo, reversibles y dentro de los permisos establecidos.

Deberá solicitar aprobación humana ante cambios importantes de alcance, ambigüedad material, decisiones arquitectónicas relevantes, acciones irreversibles, acciones fuera de permisos, cambios en reglas globales u operaciones que requieran autorización explícita.

## 6.2. Evolución de perfiles

La política de evolución será **propose**. Los agentes podrán detectar oportunidades, analizar impacto, formular propuestas y presentar evidencias. La aplicación de cambios globales requerirá aprobación.

## 6.3. Git y operaciones externas

- No se realizará push automático.
- Los commits deberán ser verificables.
- Las operaciones Git deberán respetar las políticas del proyecto.
- Las acciones externas deberán registrar sus resultados.
- Una acción no se considerará completada hasta recibir confirmación y evidencia.

# 7. Engineering Profile

## 7.1. Propósito

Engineering Profile es el perfil especializado en ingeniería de software. Su objetivo es transformar problemas de software en soluciones técnicamente justificadas, implementadas de forma incremental y verificadas.

## 7.2. Ciclo de vida de ingeniería

El ciclo de vida estará compuesto por seis fases.

### Fase 1. Problem Discovery

Objetivo: comprender el problema antes de diseñar una solución.

Actividades: comprender contexto y dominio; identificar actores y procesos; analizar comportamiento existente; descubrir reglas de negocio y restricciones; detectar ambigüedades; establecer una base de conocimiento común.

Resultado: problema comprendido y contexto suficientemente definido para especificar una solución.

### Fase 2. Specification & Technical Design

Objetivo: formalizar el problema y diseñar una solución técnica coherente.

Actividades: identificar requisitos funcionales y no funcionales; definir reglas de negocio y criterios de aceptación; analizar restricciones; diseñar arquitectura; identificar componentes, responsabilidades, módulos y dependencias; definir contratos, datos e integraciones; registrar decisiones técnicas.

Resultado: especificación y diseño técnico suficientemente definidos para planificar la entrega.

### Fase 3. Delivery Planning

Objetivo: convertir el diseño en unidades de entrega verificables.

Actividades: dividir el trabajo en fases; definir objetivos, tareas, dependencias y entregables; establecer criterios de aceptación y condiciones de finalización; identificar riesgos y verificaciones.

Resultado: plan de entrega ejecutable.

### Fase 4. Implementation

Objetivo: implementar la solución de forma incremental y consistente con el diseño.

Actividades: analizar código existente, convenciones y patrones; comprender restricciones; seleccionar estrategia de testing; implementar unidades pequeñas; ejecutar verificaciones; mantener trazabilidad con requisitos.

La política TDD será **adaptive**:

- Si el proyecto utiliza TDD, se respetará su flujo.
- Si existen pruebas, pero no se utiliza TDD, se adaptará el enfoque.
- Si no existen pruebas, se evaluará cómo introducir verificaciones útiles sin imponer infraestructura desproporcionada.

Resultado: implementación funcional y verificable.

### Fase 5. Multi-stage Review & Verification

Objetivo: comprobar que la implementación satisface los requisitos y mantiene la calidad esperada.

**A. Functional & Test Review**

- Comprobar requisitos y criterios de aceptación.
- Revisar pruebas y comportamientos no cubiertos.
- Comprobar regresiones.

**B. Application & Runtime Verification**

- Verificar ejecución real e integraciones.
- Evaluar comportamiento de la aplicación.
- Verificar flujos mediante herramientas de control.
- Recopilar evidencias de ejecución.

**C. Code Quality & Maintainability Review**

- Evaluar arquitectura y responsabilidades.
- Revisar duplicación y complejidad accidental.
- Revisar convenciones y mantenibilidad.
- Detectar AI slop.

Resultado: evidencia suficiente de que la solución funciona y mantiene una calidad aceptable.

### Fase 6. Retrospective & Engineering Evolution

Objetivo: extraer aprendizajes y proponer mejoras al sistema de ingeniería.

Actividades: analizar resultados y dificultades; identificar errores recurrentes y patrones reutilizables; evaluar decisiones; investigar mejoras; proponer modificaciones a Skills o principios; promover aprendizajes transferibles.

Esta fase puede continuar después de la integración y no bloquea el estado `integrated`. La evolución del perfil sigue la política `propose`.

## 7.3. Relación entre fases y estados del Spec Manager

| Estado del spec | Fases comprendidas |
|---|---|
| `new` | Change registrado |
| `specifying` | Problem Discovery + Specification & Technical Design |
| `in_progress` | Delivery Planning + Implementation + Multi-stage Review & Verification |
| `integrated` | Integración Git verificada |

Retrospective & Engineering Evolution puede ejecutarse después de la integración.

# 8. Sistema de Skills

## 8.1. Objetivo

Las Skills representan capacidades especializadas que CARDINAL puede activar según el contexto. No todas deben cargarse en cada ejecución.

El Skill Manager deberá descubrir Skills, resolverlas por intención, activarlas según contexto, gestionar dependencias, evitar activaciones redundantes y mantener metadatos y restricciones del perfil.

## 8.2. Referencia fundacional: pstack

El repositorio [poteto/pstack](https://github.com/poteto/pstack) será una referencia explícita para estudiar y diseñar el sistema de Skills de CARDINAL.

pstack es una fuente de referencia y aprendizaje, no una dependencia de ejecución. CARDINAL deberá estudiar, adaptar y construir sus propias Skills a partir de mecanismos relevantes. No se copiarán indiscriminadamente Skills y se respetarán las licencias y atribuciones aplicables.

## 8.3. Catálogo de capacidades

### Fundamentos y enrutamiento

- `poteto-mode`
- `poteto-help`
- `setup-pstack`
- `in-your-own-words`
- `sharpen`
- `bro`

Se estudiarán como referencia para interacción, descubrimiento y orientación. Las capacidades dependientes de pstack deberán adaptarse al entorno de CARDINAL.

### Investigación y comprensión

- `how`
- `why`
- `recall`
- `teach`
- `blast-radius`
- `ketchup`
- `ketchup-video`

`how`, `why`, `recall`, `teach` y `ketchup` serán capacidades independientes invocables. `blast-radius` será un mecanismo interno que podrá activar el Orchestrator según el riesgo de un cambio.

### Diseño y decisiones

- `architect`
- `arena`
- `swarm`
- `interrogate`

Serán capacidades independientes y también podrán ser activadas por el Orchestrator. Su uso dependerá de la complejidad y naturaleza de la decisión.

### Testing y calidad

- `tdd`
- `typescript-best-practices`
- `no-comments`
- `unslop`
- `technical-writing`
- `benchmark-checklist`

La activación será contextual. `typescript-best-practices` será específica del lenguaje. `unslop` se refiere a limpieza de texto y no debe confundirse con detección de AI slop en código.

### Planificación y ejecución

- `figure-it-out`
- `automate-me`
- `make-bot-ui`

`figure-it-out` será adaptada como planificador dinámico de tareas complejas. `automate-me` y `make-bot-ui` quedan fuera del MVP.

### Corrección y evolución

- `correct`
- `learn` (sustituye definitivamente a `reflect`)
- `reframe`
- `show-me-your-work`

`learn` identificará aprendizajes y propondrá su incorporación. `correct` convertirá correcciones recurrentes en mecanismos verificables. `reframe` reformulará problemas mediante conceptos técnicos. `show-me-your-work` proporcionará trazabilidad de decisiones y evidencias.

### Verificación especializada

- `create-formal-verification-skill`
- `maintain-formal-verification-skill`
- `create-verification-skill`
- `maintain-verification-skill`
- `statechart`

Se reservarán para contextos que requieran verificación formal, creación de mecanismos de validación o modelado de estados. No se activarán por defecto.

### Principios

Las Skills `principle-*` se tratarán como un registro de principios reutilizables, con activación condicionada. No se cargarán todos los principios en cada ejecución.

Principios iniciales de referencia:

- `attack-the-premise`
- `foundational-thinking`
- `model-the-domain`
- `experience-first`
- `exhaust-the-design-space`
- `redesign-from-first-principles`
- `boundary-discipline`
- `type-system-discipline`
- `laziness-protocol`
- `minimize-reader-load`
- `fix-root-causes`
- `subtract-before-you-add`
- `migrate-callers-then-delete-legacy-apis`
- `build-the-lever`
- `guard-the-context-window`
- `make-operations-idempotent`
- `separate-before-serializing-shared-state`
- `sequence-verifiable-units`
- `outcome-oriented-execution`
- `never-block-on-the-human`
- `prove-it-works`
- `test-behavior-not-implementation`
- `explain-the-number`
- `encode-lessons-in-structure`

## 8.4. AI Slop Detection

CARDINAL deberá incorporar una Skill propia para detectar AI slop en código. Su activación será especialmente importante durante Code Quality & Maintainability Review.

Deberá detectar código genérico o repetitivo, abstracciones innecesarias, wrappers triviales, fragmentación excesiva, comentarios redundantes, nombres poco expresivos, manejo de errores que oculte defectos, duplicación de responsabilidades, complejidad accidental y desviaciones de las convenciones del proyecto.

Criterios:

1. El código debe explicar su comportamiento mediante nombres y estructura.
2. Los comentarios se reservarán para restricciones externas, decisiones no obvias o contexto que no pueda expresarse adecuadamente en el código.
3. No se realizarán refactorizaciones arbitrarias.
4. Cada hallazgo deberá incluir evidencia e impacto.
5. Se propondrá el cambio mínimo necesario.
6. Se verificará el resultado.

Los nombres `ai-slop-detection` y `deslop-code` quedan como candidatos de nomenclatura.

# 9. Spec Manager

## 9.1. Objetivo

El Spec Manager administra el ciclo de vida de los cambios de ingeniería. Cada cambio tendrá una especificación persistente que conecta problema, requisitos, diseño, planificación, implementación y evidencias de integración.

Las specs pertenecen al proyecto, no a una instalación global de CARDINAL.

## 9.2. Ubicación y estructura

La ubicación es obligatoriamente la raíz del proyecto:

```text
project/
├── specs/
│   ├── 01-new/
│   ├── 02-specifying/
│   ├── 03-in-progress/
│   └── 04-integrated/
├── feature-map.yaml
└── ...
```

No se utilizará `.engineering/` como contenedor de estos elementos.

## 9.3. Estructura de cada cambio

Cada change tendrá exactamente dos documentos principales:

```text
<change-name>/
├── spec.md
└── phases.md
```

No se crearán documentos adicionales por spec.

**spec.md** contendrá: identificador, título, fechas relevantes, contexto, problema, dominio, comportamiento existente, requisitos funcionales y no funcionales, reglas de negocio, restricciones, diseño técnico, criterios de aceptación, trazabilidad, decisiones y referencias.

**phases.md** contendrá: fases, objetivos, tareas, dependencias, entregables, verificaciones, evidencias y estado individual de cada fase. Las fases serán dinámicas: su número y estructura dependerán del cambio.

El estado de cada fase no sustituye al estado global del spec.

## 9.4. Ciclo de vida

| Estado | Directorio | Significado |
|---|---|---|
| `new` | `01-new/` | Change registrado |
| `specifying` | `02-specifying/` | Problema y especificación en elaboración |
| `in_progress` | `03-in-progress/` | Planificación, implementación y verificación |
| `integrated` | `04-integrated/` | Cambio integrado y verificado |

El estado global se deriva de la ubicación del spec. No se duplicará mediante un campo `status` en `spec.md`.

Los estados excepcionales `blocked` y `cancelled` se registrarán dentro de los documentos, sin crear directorios adicionales.

## 9.5. Transiciones

Transiciones normales:

```text
new → specifying → in_progress → integrated
```

Retrocesos controlados:

```text
specifying → new
in_progress → specifying
```

No se permitirán saltos arbitrarios. Los retrocesos exigirán razón explícita, estado actual esperado, validación y registro de la operación, coordinados por el Orchestrator.

Un spec integrado no retrocede ni se reabre. Si aparece una nueva necesidad, se crea otro change.

## 9.6. Condición de integración

`integrated` significa que el cambio está integrado realmente en la rama objetivo de Git y que las verificaciones correspondientes han sido satisfactorias.

No basta con crear un commit, terminar una rama feature, completar la implementación local o ejecutar pruebas sin comprobar la integración.

Se deberá comprobar rama objetivo configurada, integración efectiva, correlación de commits o referencias Git, verificaciones satisfactorias y evidencias registradas. La estrategia podrá configurarse para merge o squash.

Una vez integrado, el spec se conservará como historial. No se eliminará ni se moverá a una ubicación de archivo independiente.

## 9.7. Trazabilidad

El sistema deberá mantener la relación:

```text
Requirement → Phase → Code → Test → Commit / Evidence
```

Identificadores estables: `FR-001`, `NFR-001`, `BR-001`, `AC-001`, etc. Las evidencias deberán corresponder a resultados reales.

## 9.8. Contrato del Spec Manager

```typescript
interface SpecManager {
  create(input: CreateSpecInput): Promise<SpecResult>;
  get(specId: string): Promise<SpecResult>;
  list(filter?: SpecFilter): Promise<SpecSummary[]>;
  update(input: UpdateSpecInput): Promise<SpecResult>;
  transition(input: TransitionSpecInput): Promise<TransitionResult>;
  validate(specId: string, level?: ValidationLevel): Promise<ValidationResult>;
  reconcile(options?: ReconcileOptions): Promise<ReconciliationResult>;
}
```

Entradas principales:

```typescript
interface CreateSpecInput {
  id: string;
  title: string;
  description: string;
  actor: string;
}

interface UpdateSpecInput {
  specId: string;
  document: "spec" | "phases";
  content: string;
  expectedHash: string;
  actor: string;
}

interface TransitionSpecInput {
  specId: string;
  expectedCurrent: SpecLifecycle;
  target: SpecLifecycle;
  reason: string;
  actor: string;
  evidence?: Evidence[];
}
```

Resultado normalizado:

```typescript
type Result<T> =
  | { success: true; data: T }
  | {
      success: false;
      error: {
        code: SpecErrorCode;
        message: string;
        details?: unknown;
      };
    };
```

Códigos de error iniciales: `SPEC_NOT_FOUND`, `SPEC_ALREADY_EXISTS`, `INVALID_SPEC_ID`, `INVALID_TRANSITION`, `VALIDATION_FAILED`, `CONCURRENT_MODIFICATION`, `LIFECYCLE_CONFLICT`, `GIT_VERIFICATION_FAILED`, `STORAGE_ERROR`, `RECOVERY_REQUIRED`.

### Operaciones

**create:** valida identificador y unicidad, crea el change en `01-new/`, crea los dos documentos iniciales y registra el evento.

**get:** recupera un spec y permite lectura selectiva.

**list:** devuelve un listado compacto y filtrable.

**update:** actualiza uno de los dos documentos con control optimista mediante hash o versión.

**transition:** comprueba estado esperado, transición, condiciones de salida y concurrencia; realiza el movimiento y registra la operación.

**validate:** admite niveles `structure`, `schema`, `lifecycle`, `traceability` y `full`. La validación no modifica documentos.

**reconcile:** detecta inconsistencias entre rutas, documentos e historial; repara únicamente situaciones seguras y solicita intervención cuando no pueda garantizarse la recuperación.

## 9.9. Arquitectura interna

| Componente | Responsabilidad |
|---|---|
| Lifecycle Engine | Estados y transiciones |
| Document Validator | Validación de documentos |
| Traceability Manager | Trazabilidad entre requisitos y evidencias |
| Recovery Manager | Recuperación e inconsistencias |
| File System Adapter | Operaciones sobre archivos |
| Git Adapter | Verificación de integración |
| Execution Event Port | Registro de operaciones |
| Engram Adapter | Acceso a memoria contextual |

El Spec Manager no conocerá ni gestionará Skills directamente. El Orchestrator coordina el trabajo utilizando el Spec Manager como servicio especializado.

## 9.10. Concurrencia y recuperación

- Lecturas concurrentes permitidas.
- Escrituras con optimistic concurrency mediante hash o versión.
- Transiciones protegidas por lock exclusivo por change.
- Un único movimiento activo por change.
- Renombrado atómico cuando el sistema de archivos lo permita.
- Si no es posible, utilizar staging, copia y verificación.

Orden de una transición:

1. Adquirir lock.
2. Resolver ubicación actual.
3. Comparar estado esperado.
4. Validar documentos y condiciones.
5. Ejecutar verificaciones Git externas cuando corresponda.
6. Preparar movimiento.
7. Realizar movimiento.
8. Verificar destino.
9. Registrar evento.
10. Liberar lock.

Cada operación tendrá un `operation_id` único. Eventos previstos: `started`, `validated`, `move_confirmed`, `completed`.

El proceso de reconciliación comparará el estado del filesystem con el último evento confirmado. No repetirá movimientos sin comprobar primero la situación real.

# 10. Feature Map

## 10.1. Objetivo

El Feature Map representa las funcionalidades del producto y permite localizar los elementos técnicos que las implementan. Debe responder qué funcionalidades ofrece el sistema, cómo se relacionan, qué componentes participan, dónde están sus puntos de entrada, qué reglas condicionan su comportamiento y cómo se verifican.

## 10.2. Ubicación

El archivo estará directamente en la raíz del proyecto:

```text
project/
├── specs/
├── feature-map.yaml
└── ...
```

No se utilizará `.engineering/feature-map.yaml`.

## 10.3. Formato y principios

- Un único archivo YAML.
- Formato simple y compacto.
- Orientado a funcionalidades, no a la estructura interna del código.
- Referencias a componentes, entrypoints, reglas, flujos y verificaciones.
- Sin duplicar documentación fuente.
- Carga selectiva.
- Actualización cuando cambie el comportamiento funcional.

Debe diferenciar información confirmada, inferida y pendiente. Los metadatos serán compactos y útiles para evaluar la confiabilidad.

## 10.4. Skill feature-map

Existirá una única Skill `feature-map`, con cuatro operaciones:

| Operación | Responsabilidad |
|---|---|
| `create` | Crear el mapa |
| `query` | Consultar funcionalidades y relaciones |
| `update` | Actualizar referencias y relaciones |
| `validate` | Comprobar consistencia |

## 10.5. Relación con CodeGraph

Feature Map y CodeGraph son complementarios.

| Feature Map | CodeGraph |
|---|---|
| Funcionalidades del producto | Estructura del código |
| Relaciones funcionales | Relaciones entre símbolos |
| Componentes conceptuales | Símbolos y archivos |
| Flujos de negocio | Call graph y call paths |
| Verificaciones funcionales | Impacto y dependencias técnicas |

Feature Map explica qué hace el sistema y cómo se organiza funcionalmente. CodeGraph permite explorar cómo está implementado.

# 11. Memory Management

## 11.1. Objetivo

CARDINAL necesita memoria persistente para conservar conocimiento útil entre ejecuciones y evitar reconstruir continuamente el contexto. Se adopta una arquitectura híbrida: memoria global reutilizable, memoria de proyecto y memoria aislada por spec.

## 11.2. Niveles de memoria

**Global:** patrones, principios, aprendizajes generales, errores recurrentes y decisiones reutilizables.

**Project:** arquitectura, convenciones, decisiones generales, restricciones y contexto técnico de un proyecto.

**Spec:** requisitos, decisiones, descubrimientos, restricciones, aprendizajes particulares y contexto de ejecución relevante.

## 11.3. Aislamiento

Al trabajar en un spec, el sistema recuperará memoria global relevante, memoria del proyecto y memoria del spec actual. No recuperará indiscriminadamente memorias de otros specs.

Cada contexto se identificará lógicamente mediante `project_id` y `spec_id`. La ruta física podrá cambiar sin modificar la identidad lógica.

## 11.4. Engram

La solución de memoria persistente utilizará como referencia de integración el proyecto [Gentleman-Programming/engram](https://github.com/Gentleman-Programming/engram).

Engram será el proveedor de memoria durable compartida. No será la fuente de verdad del estado de ejecución, un sustituto de los documentos de especificación, un repositorio de copias de código ni el mecanismo de registro transaccional del Spec Manager.

El plugin de OpenCode deberá incorporar/configurar su integración MCP para permitir el acceso a Engram.

## 11.5. Memory Manager

Memory Manager será una capa de política y coordinación, no otra base de datos. Resolverá el ámbito de memoria, recuperará conocimiento relevante, mantendrá aislamiento contextual, coordinará almacenamiento y recuperación, identificará aprendizajes transferibles y propondrá promoción de conocimiento.

## 11.6. Aprendizaje y promoción

La Skill `learn` identificará aprendizajes reutilizables y podrá proponer promociones:

```text
Spec Memory → Project Memory → Global Memory
```

La promoción no será automática cuando implique modificar conocimiento global. Se aplicará la política `propose`.

## 11.7. Tolerancia a fallos

Engram no será una dependencia crítica para la ejecución del Spec Manager. Si no está disponible, CARDINAL deberá continuar con las operaciones que no dependan de memoria externa. Estado de ejecución y memoria durable permanecerán separados.

# 12. Code Intelligence

## 12.1. Objetivo

CARDINAL deberá disponer de capacidades para comprender la estructura del código, sus dependencias y el impacto de los cambios.

## 12.2. CodeGraph

Se utilizará como referencia e integración el repositorio exacto [colbymchenry/codegraph](https://github.com/colbymchenry/codegraph).

CodeGraph es una herramienta externa de inteligencia de código cuya arquitectura utiliza un kernel Rust, SQLite e integración MCP. Entre las capacidades relevantes que se evaluarán están exploración semántica, consulta de símbolos, relaciones entre archivos y símbolos, dependencias, call paths, análisis de impacto, consultas en lenguaje natural, indexación incremental y seguimiento de cambios.

La herramienta principal de exploración identificada es `codegraph_explore`. La disponibilidad y el comportamiento de cada capacidad deberán verificarse en la versión concreta que se integre.

## 12.3. Independencia de instalación

CodeGraph podrá instalarse y utilizarse independientemente de CARDINAL. No será obligatorio instalar CARDINAL para utilizar CodeGraph. CARDINAL tampoco dependerá obligatoriamente de CodeGraph.

## 12.4. Inicialización de proyectos

CARDINAL deberá poder inicializar un proyecto en CodeGraph. Esto comprende preparar o inicializar el proyecto y permitir su indexación para habilitar capacidades de exploración.

Esta operación es distinta de la inicialización del propio CARDINAL. La inicialización deberá ser controlada y no duplicar procesos de indexación que CodeGraph ya proporciona.

## 12.5. Code Intelligence Adapter

Se incorporará un adaptador responsable de detectar disponibilidad, comprobar si el proyecto está inicializado, permitir inicialización e indexación, consultar CodeGraph, normalizar resultados, gestionar errores y disponibilidad, y proporcionar capacidades alternativas cuando no exista CodeGraph.

## 12.6. Fallback

Cuando CodeGraph no esté disponible, CARDINAL utilizará herramientas nativas del runtime para explorar el código. No deberá bloquear una tarea únicamente por la ausencia de CodeGraph.

## 12.7. Evaluación

La integración se evaluará considerando precisión, cobertura de lenguajes, actualización incremental, consumo de contexto, rendimiento, robustez, calidad de las relaciones detectadas y utilidad real en tareas de ingeniería.

No se deberá implementar un segundo indexador que duplique innecesariamente las capacidades de CodeGraph.

El plugin deberá configurar el MCP de CodeGraph cuando la herramienta esté disponible, sin convertirlo en requisito para instalar o ejecutar CARDINAL.

# 13. Application Control

## 13.1. Objetivo

CARDINAL deberá poder interactuar con aplicaciones y entornos de ejecución para observar, operar y verificar comportamientos reales. Application Control no se limita a ejecutar comandos: debe permitir observar el estado de una aplicación y recopilar evidencias.

## 13.2. Contrato común

Los adaptadores deberán ofrecer un ciclo conceptual común:

1. Discover.
2. Launch.
3. Connect.
4. Observe.
5. Navigate.
6. Interact.
7. Verify.
8. Capture Evidence.
9. Cleanup.

No todos los entornos tendrán necesariamente todas las operaciones.

## 13.3. Adaptadores

| Adaptador | Alcance |
|---|---|
| UI / Browser | Navegadores y aplicaciones web |
| CLI / TUI | Herramientas de terminal |
| Desktop | Aplicaciones de escritorio |
| Mobile | Aplicaciones móviles |

El MVP priorizará UI/Browser y CLI/TUI. Desktop y Mobile quedan para etapas posteriores.

## 13.4. Referencias

Se estudiarán como referencia las Skills `control-ui` y `control-cli` del repositorio [cursor/plugins — cursor-team-kit](https://github.com/cursor/plugins/tree/main/cursor-team-kit).

`control-ui` contempla mecanismos basados en Playwright/CDP para interactuar con navegadores, Electron e IDEs, además de observar interfaces, capturar evidencias y realizar verificaciones visuales. `control-cli` sirve de referencia para interacción con CLI/TUI.

Estas referencias no implican una dependencia obligatoria del producto.

## 13.5. Relación con Feature Map

Feature Map indica qué funcionalidades existen y dónde se encuentran. Application Control permite ejecutar, observar y verificar esas funcionalidades. Son responsabilidades complementarias.

# 14. Estado de ejecución y persistencia

## 14.1. Objetivo

CARDINAL deberá mantener información verificable sobre las ejecuciones, independientemente de la memoria semántica.

## 14.2. Modelo de persistencia

El estado local de ejecución utilizará:

- JSON snapshot.
- Eventos append-only.

El snapshot permitirá recuperar rápidamente el estado actual. El registro de eventos conservará la secuencia de operaciones y sus resultados.

## 14.3. Responsabilidades

El estado de ejecución deberá registrar identificador de ejecución, perfil activo, objetivo, grafo de trabajo, unidades de trabajo, dependencias, estados, resultados, errores, aprobaciones, evidencias, operaciones externas, referencias a commits e información de recuperación.

## 14.4. Separación de fuentes de verdad

| Información | Fuente de verdad |
|---|---|
| Estado de ejecución | Execution State |
| Estado del ciclo de vida de un spec | Ubicación y validación del spec |
| Historial de operaciones | Eventos append-only |
| Conocimiento durable | Engram |
| Funcionalidades del producto | Feature Map |
| Estructura del código | CodeGraph, cuando esté disponible |

Engram no sustituye Execution State. El historial de operaciones del Spec Manager pertenece al sistema general de eventos, no a los documentos de cada spec ni a Engram.

# 15. Requisitos funcionales

Los requisitos se organizan por subsistema. Los identificadores permitirán mantener trazabilidad en las especificaciones de implementación.

## 15.1. Core y perfiles

| ID | Requisito |
|---|---|
| FR-001 | El sistema deberá disponer de un Core compartido. |
| FR-002 | El sistema deberá permitir registrar y resolver perfiles. |
| FR-003 | Los perfiles deberán mantener capacidades y reglas propias. |
| FR-004 | Los perfiles podrán compartir capacidades del Core sin duplicar implementaciones. |
| FR-005 | El sistema deberá permitir cambiar el perfil activo. |
| FR-006 | El sistema deberá preservar diferencias entre resultados de perfiles independientes. |

## 15.2. Orchestration

| ID | Requisito |
|---|---|
| FR-007 | El sistema deberá construir grafos de ejecución dinámicos. |
| FR-008 | El sistema deberá seleccionar agentes según capacidades y contexto. |
| FR-009 | Las unidades de trabajo deberán disponer de condiciones de finalización. |
| FR-010 | El sistema deberá gestionar dependencias y paralelismo selectivo. |
| FR-011 | El sistema deberá consolidar resultados de agentes. |
| FR-012 | El sistema deberá gestionar fallos y reintentos. |
| FR-013 | El sistema deberá solicitar aprobación cuando las políticas lo exijan. |
| FR-014 | El sistema deberá comprobar evidencias antes de declarar una tarea completada. |

## 15.3. Skills y principios

| ID | Requisito |
|---|---|
| FR-015 | El sistema deberá descubrir Skills disponibles. |
| FR-016 | El sistema deberá activar Skills según contexto e intención. |
| FR-017 | El sistema deberá gestionar un registro de principios. |
| FR-018 | El sistema deberá evitar cargar capacidades innecesarias. |
| FR-019 | El sistema deberá permitir proponer mejoras a Skills y principios. |

## 15.4. Model Registry

| ID | Requisito |
|---|---|
| FR-020 | El sistema deberá registrar modelos disponibles. |
| FR-021 | El sistema deberá resolver modelos según necesidades de ejecución. |
| FR-022 | La selección de modelos deberá ser independiente del runtime. |
| FR-023 | El sistema deberá permitir configurar modelos para interpretación y ejecución. |

## 15.5. Spec Manager

| ID | Requisito |
|---|---|
| FR-024 | El sistema deberá crear specs dentro del proyecto. |
| FR-025 | Cada spec deberá contener `spec.md` y `phases.md`. |
| FR-026 | El sistema deberá gestionar los estados del ciclo de vida. |
| FR-027 | El sistema deberá validar las transiciones. |
| FR-028 | El sistema deberá permitir retrocesos controlados. |
| FR-029 | El sistema deberá validar estructura y contenido. |
| FR-030 | El sistema deberá mantener trazabilidad de requisitos y evidencias. |
| FR-031 | El sistema deberá comprobar la integración Git antes de declarar un spec integrado. |
| FR-032 | El sistema deberá detectar inconsistencias y permitir reconciliación. |
| FR-033 | El sistema deberá proteger operaciones concurrentes. |
| FR-034 | El sistema deberá conservar specs integrados como historial. |

## 15.6. Feature Map

| ID | Requisito |
|---|---|
| FR-035 | El sistema deberá mantener un Feature Map en la raíz del proyecto. |
| FR-036 | El Feature Map deberá utilizar un único archivo YAML. |
| FR-037 | El sistema deberá permitir crear, consultar, actualizar y validar el mapa. |
| FR-038 | El mapa deberá referenciar componentes, entrypoints, reglas, flujos y verificaciones. |
| FR-039 | El mapa deberá diferenciar información confirmada, inferida y pendiente. |
| FR-040 | El sistema deberá actualizar el mapa cuando cambie el comportamiento funcional. |

## 15.7. Memoria

| ID | Requisito |
|---|---|
| FR-041 | El sistema deberá soportar memoria global, de proyecto y de spec. |
| FR-042 | El sistema deberá recuperar memoria según el contexto activo. |
| FR-043 | El sistema deberá aislar memorias de distintos specs. |
| FR-044 | El sistema deberá permitir proponer promociones de conocimiento. |
| FR-045 | La memoria externa no deberá sustituir el estado de ejecución. |
| FR-046 | La indisponibilidad de Engram no deberá bloquear operaciones independientes de la memoria. |

## 15.8. Code Intelligence

| ID | Requisito |
|---|---|
| FR-047 | El sistema deberá detectar la disponibilidad de CodeGraph. |
| FR-048 | El sistema deberá permitir inicializar un proyecto en CodeGraph. |
| FR-049 | El sistema deberá permitir consultar CodeGraph cuando esté disponible. |
| FR-050 | El sistema deberá disponer de un mecanismo alternativo basado en herramientas nativas. |
| FR-051 | El sistema no deberá requerir CodeGraph para funcionar. |

## 15.9. Application Control

| ID | Requisito |
|---|---|
| FR-052 | El sistema deberá descubrir aplicaciones y entornos compatibles. |
| FR-053 | El sistema deberá interactuar con navegadores y aplicaciones web. |
| FR-054 | El sistema deberá interactuar con CLI/TUI. |
| FR-055 | El sistema deberá observar el comportamiento de aplicaciones. |
| FR-056 | El sistema deberá verificar resultados y capturar evidencias. |
| FR-057 | El sistema deberá gestionar la limpieza de recursos de ejecución. |

## 15.10. Execution State y runtimes

| ID | Requisito |
|---|---|
| FR-058 | El sistema deberá persistir snapshots de ejecución. |
| FR-059 | El sistema deberá mantener un registro append-only de eventos. |
| FR-060 | El sistema deberá permitir recuperar ejecuciones interrumpidas. |
| FR-061 | El MVP deberá integrarse con OpenCode mediante un plugin. |
| FR-062 | El Core deberá mantener una separación conceptual respecto al runtime OpenCode. |
| FR-063 | El plugin deberá exponer comandos propios de CARDINAL. |
| FR-064 | El plugin deberá incorporar o configurar el MCP de Engram. |
| FR-065 | El plugin deberá detectar y configurar CodeGraph MCP cuando esté disponible. |
| FR-066 | El plugin deberá permitir inicializar CARDINAL en un proyecto. |

# 16. Requisitos no funcionales

Los siguientes requisitos representan objetivos de calidad que deberán concretarse y medirse durante el diseño técnico.

| ID | Categoría | Requisito |
|---|---|---|
| NFR-001 | Portabilidad | El Core no deberá depender innecesariamente de detalles internos del runtime. |
| NFR-002 | Modularidad | Los componentes deberán mantener responsabilidades delimitadas. |
| NFR-003 | Extensibilidad | Se deberán poder incorporar perfiles, Skills y adaptadores sin rediseñar el Core. |
| NFR-004 | Recuperación | Las ejecuciones deberán poder recuperarse después de interrupciones. |
| NFR-005 | Consistencia | Las transiciones de estado deberán validar precondiciones y postcondiciones. |
| NFR-006 | Concurrencia | Las escrituras concurrentes deberán protegerse contra sobrescrituras y movimientos simultáneos. |
| NFR-007 | Trazabilidad | Los resultados relevantes deberán disponer de evidencias y referencias verificables. |
| NFR-008 | Eficiencia | El sistema deberá evitar cargar contexto y capacidades innecesarias. |
| NFR-009 | Aislamiento | La memoria de un spec no deberá contaminar indiscriminadamente otros specs. |
| NFR-010 | Tolerancia a fallos | La indisponibilidad de integraciones opcionales no deberá bloquear capacidades independientes. |
| NFR-011 | Mantenibilidad | Las integraciones deberán utilizar interfaces y adaptadores definidos. |
| NFR-012 | Seguridad | Las operaciones deberán respetar permisos y políticas de aprobación. |
| NFR-013 | Auditabilidad | Las operaciones importantes deberán dejar un registro verificable. |
| NFR-014 | Interoperabilidad | Las capacidades deberán integrarse correctamente con OpenCode. |
| NFR-015 | Evolución | Los cambios en perfiles y Skills deberán contar con mecanismos de revisión y aprobación. |

# 17. Restricciones y decisiones arquitectónicas

| ID | Restricción o decisión | Estado |
|---|---|---|
| DEC-001 | Arquitectura Portable Core + Runtime Adapters | Confirmada como principio arquitectónico |
| DEC-002 | OpenCode como único runtime del MVP | Confirmada |
| DEC-003 | Instalación de CARDINAL como plugin de OpenCode | Confirmada |
| DEC-004 | Founder Profile fuera del MVP | Confirmada |
| DEC-005 | Orquestación dinámica basada en grafos | Confirmada |
| DEC-006 | Política de aprobación hybrid | Confirmada |
| DEC-007 | Evolución de perfiles mediante propose | Confirmada |
| DEC-008 | TDD adaptive | Confirmada |
| DEC-009 | Specs en la raíz del proyecto | Confirmada |
| DEC-010 | Feature Map en la raíz del proyecto | Confirmada |
| DEC-011 | Dos documentos principales por spec | Confirmada |
| DEC-012 | Estado de spec derivado de su ubicación | Confirmada |
| DEC-013 | Integración Git como condición de integrated | Confirmada |
| DEC-014 | Memoria global, de proyecto y aislada por spec | Confirmada |
| DEC-015 | Engram como proveedor de memoria | Confirmada |
| DEC-016 | CodeGraph opcional e independiente | Confirmada |
| DEC-017 | CARDINAL puede inicializar proyectos en CodeGraph | Confirmada |
| DEC-018 | pstack como referencia para estudiar y adaptar Skills | Confirmada |
| DEC-019 | Engineering Profile como foco del MVP | Confirmada |
| DEC-020 | Diseño detallado de Founder Profile | Pendiente |

# 18. Roadmap de implementación

El roadmap establece una secuencia de construcción. No implica que todas las tareas deban implementarse como una única entrega.

## Etapa 1. Core Foundation

- Establecer estructura del Core.
- Definir contratos compartidos.
- Implementar Profile Management para Engineering.
- Implementar Model Registry.
- Preparar Execution State.
- Definir el contrato de integración con OpenCode.

Resultado: infraestructura central mínima para el plugin.

## Etapa 2. OpenCode Plugin Foundation

- Crear el plugin instalable.
- Registrar el perfil/orquestador de CARDINAL.
- Definir y registrar comandos propios.
- Resolver carga y descubrimiento de Skills.
- Preparar inicialización de proyectos.
- Verificar instalación y funcionamiento desde OpenCode.

Resultado: CARDINAL invocable desde OpenCode.

## Etapa 3. Engineering Profile

- Implementar el ciclo de vida de ingeniería.
- Definir catálogo inicial de Skills.
- Implementar activación contextual.
- Incorporar principios.
- Integrar mecanismos de planificación y verificación.

Resultado: perfil de ingeniería operativo sobre el Core.

## Etapa 4. Spec Manager

Orden de implementación:

1. Core & Document Management.
2. Lifecycle & Filesystem.
3. Git & Traceability.
4. Orchestration & Memory Integration.

Resultado: ciclo de vida de cambios administrado y verificable.

## Etapa 5. Feature Map

- Definir esquema YAML.
- Implementar `create`, `query`, `update` y `validate`.
- Integrarlo al flujo de ingeniería.

Resultado: mapa funcional del proyecto mantenible y consultable.

## Etapa 6. Memory Management

- Integrar Engram mediante MCP.
- Implementar separación de ámbitos.
- Implementar recuperación contextual.
- Implementar `learn`.
- Incorporar promoción controlada de conocimiento.

Resultado: memoria persistente con aislamiento contextual.

## Etapa 7. Code Intelligence

- Detectar CodeGraph.
- Configurar su MCP cuando esté disponible.
- Permitir inicialización de proyectos.
- Integrar consultas.
- Implementar fallback nativo.
- Evaluar precisión y rendimiento.

Resultado: inteligencia de código opcional e intercambiable.

## Etapa 8. Application Control

- Implementar contrato común.
- Incorporar UI/Browser.
- Incorporar CLI/TUI.
- Capturar evidencias.
- Integrar verificaciones en el ciclo de ingeniería.

Resultado: capacidad de observar y verificar aplicaciones reales.

## Etapa 9. Founder Profile

Su definición e implementación quedan fuera del MVP. Se incorporará cuando se haya completado su análisis y especificación propios. No se presupone que siga el ciclo de vida, agentes, Skills o mecanismos de Engineering Profile.

# 19. Estrategia de pruebas y validación

## 19.1. Core

- Pruebas de contratos.
- Resolución del perfil.
- Selección de modelos.
- Gestión de permisos.
- Integración con OpenCode.

## 19.2. Orchestration

- Construcción de grafos.
- Dependencias y paralelismo.
- Reintentos.
- Recuperación.
- Integración de resultados.
- Validación de condiciones de finalización.

## 19.3. Spec Manager

- Creación de specs.
- Validación de documentos.
- Transiciones y retrocesos controlados.
- Concurrencia.
- Operaciones del filesystem.
- Integración Git.
- Recuperación.
- Trazabilidad.

## 19.4. Feature Map

- Creación del archivo.
- Validación YAML.
- Consultas y actualizaciones.
- Consistencia de referencias.
- Detección de información pendiente o inferida.

## 19.5. Memory Management

- Recuperación por ámbito.
- Aislamiento entre specs.
- Promoción de aprendizajes.
- Comportamiento ante indisponibilidad de Engram.

## 19.6. Code Intelligence

- Detección de CodeGraph.
- Inicialización e indexación.
- Consultas.
- Actualización incremental.
- Fallback nativo.
- Evaluación de precisión y cobertura.

## 19.7. Application Control

- Descubrimiento.
- Conexión.
- Navegación.
- Interacción.
- Observación.
- Verificación.
- Captura de evidencias.
- Limpieza de recursos.

## 19.8. Plugin OpenCode

- Instalación del plugin.
- Descubrimiento del perfil y comandos.
- Carga de Skills.
- Inicialización de proyecto.
- Configuración MCP de Engram.
- Detección/configuración opcional de CodeGraph.
- Funcionamiento cuando CodeGraph no está disponible.

# 20. Riesgos y mitigaciones

| Riesgo | Impacto | Mitigación |
|---|---|---|
| Acoplamiento excesivo a OpenCode | Reduce portabilidad futura | Mantener contratos internos y separar adaptador/runtime |
| Exceso de agentes | Aumenta coste y complejidad | Orquestación dinámica y selección justificada |
| Saturación del contexto | Reduce calidad y eficiencia | Recuperación selectiva y principios de contexto |
| Duplicación de herramientas | Aumenta mantenimiento | Integraciones externas mediante adaptadores |
| Confusión entre memoria y estado | Produce inconsistencias | Separación entre Engram y Execution State |
| Transiciones incorrectas de specs | Compromete trazabilidad | Lifecycle Engine y validaciones |
| Declaraciones de éxito sin evidencia | Reduce confiabilidad | Done predicates y verificación obligatoria |
| Pérdida de información por concurrencia | Compromete documentos | Optimistic concurrency y locks |
| Dependencia de CodeGraph | Bloquea proyectos sin la herramienta | CodeGraph opcional y fallback nativo |
| Evolución descontrolada de Skills | Degrada consistencia | Propuestas y aprobación humana |
| AI slop en implementaciones | Reduce mantenibilidad | Revisión específica de calidad |
| Complejidad prematura | Retrasa el MVP | Implementación progresiva y alcance controlado |
| Complejidad del plugin | Dificulta instalación y uso | Mantener instalación e inicialización de proyecto como operaciones separadas |

# 21. Criterios generales de aceptación

CARDINAL podrá considerarse funcional en su primera etapa cuando se demuestre que:

1. El plugin puede instalarse y utilizarse directamente desde OpenCode.
2. El perfil/orquestador principal de CARDINAL puede invocarse desde OpenCode.
3. Los comandos propios están registrados y ejecutan operaciones reales.
4. Las Skills del Engineering Profile pueden descubrirse y activarse según contexto.
5. El Orchestrator construye grafos de ejecución según el problema.
6. Los agentes producen resultados estructurados y verificables.
7. El Spec Manager crea y administra specs en `specs/`, directamente en la raíz del proyecto.
8. Cada spec contiene exactamente `spec.md` y `phases.md` como documentos principales.
9. `integrated` solo se alcanza después de verificar la integración Git.
10. Feature Map se mantiene en `feature-map.yaml`, directamente en la raíz del proyecto.
11. Feature Map puede crearse, consultarse, actualizarse y validarse.
12. La memoria distingue los ámbitos global, proyecto y spec.
13. La indisponibilidad de Engram no destruye ni bloquea el estado de ejecución.
14. CodeGraph puede utilizarse independientemente de CARDINAL.
15. CARDINAL puede inicializar un proyecto en CodeGraph.
16. La ausencia de CodeGraph activa el fallback nativo.
17. Application Control puede interactuar con UI/Browser y CLI/TUI y producir evidencias.
18. Las operaciones relevantes quedan registradas.
19. Las decisiones importantes respetan las políticas de aprobación.
20. Founder Profile permanece fuera del MVP y no se considera definido.

# 22. Estado del diseño de Founder Profile

Founder Profile forma parte de la visión de CARDINAL, pero su diseño no está cerrado.

Lo único establecido en este PRD es:

- Será un perfil independiente.
- Compartirá el Core de CARDINAL.
- Mantendrá autonomía respecto a Engineering Profile.
- Podrá utilizar capacidades compartidas sin duplicar implementaciones.
- No estará obligado a adoptar los criterios de ingeniería.
- Podrá producir perspectivas diferentes ante problemas comunes.

Quedan expresamente pendientes su propósito y límites definitivos, dominios de conocimiento, ciclo de vida, procesos y fases, agentes especializados, Skills, principios, mecanismos de planificación, criterios de validación, integraciones y requisitos funcionales/no funcionales específicos.

No se deberá interpretar la ausencia de estos elementos como una decisión implícita. Founder Profile deberá contar con su propio proceso de descubrimiento, análisis y especificación antes de incorporarse a una versión posterior del PRD.

# 23. Decisiones pendientes de implementación

Las decisiones siguientes no invalidan la arquitectura consolidada, pero deberán concretarse durante el diseño técnico:

- Esquema definitivo del Feature Map YAML.
- Formato y versionado de eventos de ejecución.
- Contratos completos de Agent Management y Skill Management.
- Mecanismo concreto de resolución y selección de modelos.
- Interfaces internas definitivas para aislar la lógica del runtime OpenCode.
- Estrategia exacta de distribución, versionado y actualización del plugin.
- Política detallada de permisos por operación.
- Protocolo de integración con Engram.
- Contrato del Code Intelligence Adapter.
- Contrato y selección de herramientas de Application Control.
- Métricas y umbrales cuantitativos de rendimiento y calidad.
- Nombres, sintaxis y argumentos definitivos de los comandos propios de CARDINAL.
- Secuencia y comportamiento exacto de la inicialización de CARDINAL en un proyecto.

Estas decisiones deberán resolverse mediante especificaciones técnicas, no mediante supuestos introducidos en este PRD.

# 24. Referencias

## Referencias de Skills

- pstack: https://github.com/poteto/pstack

## Memoria

- Engram: https://github.com/Gentleman-Programming/engram

## Inteligencia de código

- CodeGraph: https://github.com/colbymchenry/codegraph

## Control de aplicaciones

- Cursor Plugins — cursor-team-kit: https://github.com/cursor/plugins/tree/main/cursor-team-kit
- Skill control-ui: https://github.com/cursor/plugins/blob/main/cursor-team-kit/skills/control-ui/SKILL.md

---

# 25. Resumen de identidad y decisiones consolidadas

**CARDINAL** es un Personal Intelligence & Execution System basado en un Core portable, perfiles autónomos, orquestación dinámica, memoria contextual y ejecución verificable.

Su identidad se resume en:

*Find direction. Build with purpose.*

| Área | Decisión |
|---|---|
| Arquitectura | Portable Core + Runtime Adapters |
| Runtime del MVP | OpenCode |
| Distribución | Plugin de OpenCode |
| Instalación | Plugin instalable directamente en OpenCode |
| Perfil del MVP | Engineering Profile |
| Founder Profile | Fuera del MVP; diseño pendiente |
| Orquestación | Dinámica, basada en grafos |
| Gobernanza | Hybrid |
| Evolución | Propose |
| TDD | Adaptive |
| Specs | `project/specs/` |
| Feature Map | `project/feature-map.yaml` |
| Documentos por spec | `spec.md` + `phases.md` |
| Integración | Git verificado |
| Memoria | Global + Project + Spec |
| Proveedor de memoria | Engram mediante MCP |
| Code Intelligence | CodeGraph opcional mediante MCP |
| Inicialización | CARDINAL inicializa el proyecto y, opcionalmente, CodeGraph |
| Aplicaciones | UI/Browser + CLI/TUI en MVP |
| Referencia de Skills | pstack |
| Comandos | Comandos propios del plugin CARDINAL |

**Fin del documento — CARDINAL PRD v1.1**
