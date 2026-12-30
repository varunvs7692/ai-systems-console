#!/bin/sh
set -eu

AUTH_DIR="/etc/nginx/auth"
mkdir -p "$AUTH_DIR"

nl="$(printf '\nX')"
nl="${nl%X}"
cr="$(printf '\r')"
tab="$(printf '\t')"

write_auth_conf() {
    svc="$1"
    token="$2"
    target="$AUTH_DIR/${svc}.conf"
    if [ -z "$token" ]; then
        : > "$target"
        return
    fi
    case "$token" in
        *\"*|*\;*|*\\*|*\$*|*"$cr"*|*"$nl"*|*" "*|*"$tab"*)
            echo "ERROR: ${svc} API key contains forbidden characters for nginx header injection." >&2
            exit 1
            ;;
    esac
    printf 'proxy_set_header Authorization "Bearer %s";\n' "$token" > "$target"
    chmod 600 "$target"
}

write_auth_conf "forge" "${FORGE_API_KEY:-}"
write_auth_conf "rag" "${RAG_API_KEY:-}"
write_auth_conf "lora" "${LORA_API_KEY:-}"
