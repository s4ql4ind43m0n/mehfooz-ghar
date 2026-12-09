#!/usr/bin/env bash
# Loads synthetic demo data into the LOCAL Supabase stack: uploads the sample document images,
# then runs demo_data.sql. Safe to re-run. Never point this at a real project.
set -euo pipefail
cd "$(dirname "$0")/../.."

SUPABASE="npx --yes supabase@2.33.9"
API_URL=$($SUPABASE status -o env 2>/dev/null | sed -n 's/^API_URL="\{0,1\}\([^"]*\)"\{0,1\}$/\1/p')
KEY=$($SUPABASE status -o env 2>/dev/null | sed -n 's/^SERVICE_ROLE_KEY="\{0,1\}\([^"]*\)"\{0,1\}$/\1/p')
case "$API_URL" in http://127.0.0.1:*|http://localhost:*) ;; *) echo "Refusing: $API_URL is not a local stack" >&2; exit 1;; esac

# Same folders as demo_data.sql: applicant m uses folder ...9000-0000000000<m>.
declare -a DOCS=(
  "1 cnic_front cnic_back selfie certificate"
  "2 cnic_front cnic_back"
  "3 cnic_front cnic_back certificate"
  "4 cnic_front cnic_back selfie"
  "5 cnic_front cnic_back certificate"
)
for row in "${DOCS[@]}"; do
  set -- $row; m=$1; shift
  folder="00000000-0000-4000-9000-0000000000$(printf %02d "$m")"
  for doc in "$@"; do
    code=$(curl -s -o /dev/null -w '%{http_code}' -X POST \
      "$API_URL/storage/v1/object/application-docs/pending/$folder/$doc.png" \
      -H "Authorization: Bearer $KEY" -H "apikey: $KEY" -H "x-upsert: true" -H "Content-Type: image/png" \
      --data-binary "@supabase/demo/files/$doc.png")
    [ "$code" = 200 ] || { echo "upload $folder/$doc failed: HTTP $code" >&2; exit 1; }
  done
done
echo "Uploaded sample documents."

docker exec -i supabase_db_mehfooz-ghar psql -U postgres -v ON_ERROR_STOP=1 -q < supabase/demo/demo_data.sql
docker exec supabase_db_mehfooz-ghar psql -U postgres -At -c \
  "select 'workers: ' || count(*) from worker_public_profiles union all
   select 'applications: ' || string_agg(status || '=' || c, ', ') from (select status, count(*) c from worker_applications group by 1) s union all
   select 'bookings: ' || string_agg(status || '=' || c, ', ') from (select status, count(*) c from appointments group by 1) s"
