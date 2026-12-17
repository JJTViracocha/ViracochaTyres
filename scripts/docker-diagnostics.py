#!/usr/bin/env python3
from docker_diagnostics import previous

if __name__ == '__main__':
    try:
        previous()
    except Exception:
        raise SystemExit('No se pudo recuperar el historial privado de QA.')
