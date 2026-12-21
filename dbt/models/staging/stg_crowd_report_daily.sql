-- Crowd outage reports per feeder and Pakistan day: what people said, not measurements.
select
    cast(report_date as date) as report_date,
    feeder_id,
    cast(off_reports as integer) as off_reports,
    cast(back_reports as integer) as back_reports,
    cast(low_reports as integer) as low_reports,
    source_file,
    source_sha256,
    fetched_at
from {{ source('parsed', 'crowd_report_daily') }}
