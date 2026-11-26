export const ALL_TABLES_DDL: string[] = [
  `CREATE TABLE IF NOT EXISTS device (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    serial TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL DEFAULT 'unknown',
    group_id INTEGER DEFAULT 0,
    online INTEGER NOT NULL DEFAULT 0,
    busy INTEGER NOT NULL DEFAULT 0,
    adb_serial TEXT NOT NULL DEFAULT '',
    apk_version TEXT NOT NULL DEFAULT '0.0.0',
    test_apk_version TEXT NOT NULL DEFAULT '0.0.0',
    connect_type INTEGER NOT NULL DEFAULT 0,
    update_time TEXT DEFAULT CURRENT_TIMESTAMP
  )`,

  `CREATE TABLE IF NOT EXISTS device_group (
    serial TEXT NOT NULL,
    group_id INTEGER NOT NULL,
    PRIMARY KEY (serial, group_id)
  )`,

  `CREATE TABLE IF NOT EXISTS 'group' (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE,
    remark TEXT,
    create_time TEXT DEFAULT CURRENT_TIMESTAMP
  )`,

  `CREATE TABLE IF NOT EXISTS account (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT NOT NULL,
    pwd TEXT NOT NULL,
    device TEXT DEFAULT NULL,
    username TEXT DEFAULT NULL,
    logined INTEGER NOT NULL DEFAULT 0,
    status INTEGER NOT NULL DEFAULT 0,
    packagename TEXT DEFAULT NULL,
    platform TEXT NOT NULL DEFAULT 'tiktok',
    register_time TEXT DEFAULT CURRENT_TIMESTAMP,
    last_login_time TEXT DEFAULT CURRENT_TIMESTAMP
  )`,

  `CREATE TABLE IF NOT EXISTS account_extra_usernames (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    account_id INTEGER NOT NULL,
    username TEXT NOT NULL,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(account_id) REFERENCES account(id) ON DELETE CASCADE
  )`,

  `CREATE TABLE IF NOT EXISTS account_tags (
    account_id INTEGER NOT NULL,
    tag TEXT NOT NULL,
    PRIMARY KEY (account_id, tag),
    FOREIGN KEY (account_id) REFERENCES account(id) ON DELETE CASCADE
  )`,

  `CREATE TABLE IF NOT EXISTS account_analytics (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT NOT NULL UNIQUE,
    nickname TEXT,
    country TEXT,
    user_id TEXT,
    account_created TEXT,
    followers INTEGER NOT NULL DEFAULT 0,
    following INTEGER NOT NULL DEFAULT 0,
    hearts INTEGER NOT NULL DEFAULT 0,
    videos INTEGER NOT NULL DEFAULT 0,
    friends INTEGER NOT NULL DEFAULT 0,
    synced_at INTEGER NOT NULL DEFAULT 0,
    create_time TEXT DEFAULT CURRENT_TIMESTAMP,
    update_time TEXT DEFAULT CURRENT_TIMESTAMP
  )`,

  `CREATE TABLE IF NOT EXISTS material (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    group_id INTEGER DEFAULT 0,
    name TEXT NOT NULL,
    content_type INTEGER NOT NULL DEFAULT 0,
    title TEXT DEFAULT NULL,
    no INTEGER NOT NULL DEFAULT 0,
    md5 TEXT NOT NULL,
    used INTEGER NOT NULL DEFAULT 0,
    username TEXT DEFAULT NULL,
    create_time TEXT DEFAULT CURRENT_TIMESTAMP
  )`,

  `CREATE TABLE IF NOT EXISTS tags (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE,
    create_time TEXT DEFAULT CURRENT_TIMESTAMP
  )`,

  `CREATE TABLE IF NOT EXISTS material_tags (
    material_id INTEGER NOT NULL,
    tag_id INTEGER NOT NULL,
    PRIMARY KEY (material_id, tag_id),
    FOREIGN KEY (material_id) REFERENCES material(id) ON DELETE CASCADE,
    FOREIGN KEY (tag_id) REFERENCES tags(id) ON DELETE CASCADE
  )`,

  `CREATE TABLE IF NOT EXISTS tasks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    script_name TEXT NOT NULL,
    script_args TEXT NOT NULL DEFAULT '',
    status INTEGER NOT NULL DEFAULT 0,
    remark TEXT DEFAULT NULL,
    serial TEXT NOT NULL,
    start_time TEXT DEFAULT CURRENT_TIMESTAMP,
    end_time TEXT DEFAULT CURRENT_TIMESTAMP,
    create_time TEXT DEFAULT CURRENT_TIMESTAMP,
    retry_count INTEGER NOT NULL DEFAULT 0,
    platform TEXT NOT NULL DEFAULT 'tiktok',
    source TEXT NOT NULL DEFAULT 'ui'
  )`,

  `CREATE TABLE IF NOT EXISTS api_task_params (
    task_id INTEGER PRIMARY KEY,
    script_config TEXT NOT NULL DEFAULT '{}',
    FOREIGN KEY(task_id) REFERENCES tasks(id) ON DELETE CASCADE
  )`,

  `CREATE TABLE IF NOT EXISTS task_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    task_id INTEGER NOT NULL,
    chunk TEXT NOT NULL,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(task_id) REFERENCES tasks(id) ON DELETE CASCADE
  )`,

  `CREATE TABLE IF NOT EXISTS super_marketing_datasets (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    data_type TEXT NOT NULL,
    strategy TEXT NOT NULL,
    label TEXT DEFAULT NULL,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
  )`,

  `CREATE TABLE IF NOT EXISTS super_marketing_entries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    dataset_id INTEGER NOT NULL,
    value TEXT NOT NULL,
    hash TEXT NOT NULL,
    consumed INTEGER NOT NULL DEFAULT 0,
    consumed_by TEXT DEFAULT NULL,
    consumed_at TEXT DEFAULT NULL,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(dataset_id) REFERENCES super_marketing_datasets(id) ON DELETE CASCADE
  )`,

  `CREATE TABLE IF NOT EXISTS schedule_template (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    description TEXT DEFAULT NULL,
    weekdays TEXT NOT NULL DEFAULT '1,2,3,4,5,6,7',
    group_ids TEXT DEFAULT NULL,
    device_serials TEXT DEFAULT NULL,
    enabled INTEGER NOT NULL DEFAULT 1,
    create_time TEXT DEFAULT CURRENT_TIMESTAMP,
    update_time TEXT DEFAULT CURRENT_TIMESTAMP
  )`,

  `CREATE TABLE IF NOT EXISTS schedule_time_slot (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    template_id INTEGER NOT NULL,
    start_time TEXT NOT NULL,
    script_name TEXT NOT NULL,
    script_args TEXT DEFAULT NULL,
    sort_order INTEGER NOT NULL DEFAULT 0,
    FOREIGN KEY(template_id) REFERENCES schedule_template(id) ON DELETE CASCADE
  )`,

  `CREATE TABLE IF NOT EXISTS proxy_rotations (
    device_serial TEXT PRIMARY KEY,
    rotation_url TEXT,
    method TEXT DEFAULT 'GET',
    headers TEXT NOT NULL DEFAULT '{}',
    body TEXT NOT NULL DEFAULT 'null',
    timeout_ms INTEGER DEFAULT 10000,
    wait_secs INTEGER DEFAULT 5,
    cooldown_secs INTEGER DEFAULT 30,
    last_status TEXT,
    last_message TEXT,
    last_rotated_at TEXT,
    last_username TEXT,
    create_time TEXT DEFAULT CURRENT_TIMESTAMP,
    update_time TEXT DEFAULT CURRENT_TIMESTAMP
  )`,

  `CREATE TABLE IF NOT EXISTS activity_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    serial TEXT NOT NULL,
    platform TEXT NOT NULL DEFAULT 'tiktok',
    action_type TEXT NOT NULL,
    action_data TEXT DEFAULT NULL,
    task_id INTEGER DEFAULT NULL,
    script_name TEXT DEFAULT NULL,
    status TEXT NOT NULL DEFAULT 'success',
    remark TEXT DEFAULT NULL,
    create_time TEXT DEFAULT CURRENT_TIMESTAMP
  )`,

  `CREATE TABLE IF NOT EXISTS dialog_watcher (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    conditions TEXT NOT NULL,
    action TEXT NOT NULL,
    status INTEGER NOT NULL DEFAULT 0,
    create_time TEXT DEFAULT CURRENT_TIMESTAMP
  )`,

  `CREATE TABLE IF NOT EXISTS custom_script (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    description TEXT,
    platform TEXT NOT NULL DEFAULT 'generic',
    command TEXT NOT NULL,
    working_dir TEXT,
    env_json TEXT,
    timeout_secs INTEGER NOT NULL DEFAULT 1800,
    enabled INTEGER NOT NULL DEFAULT 1,
    create_time TEXT DEFAULT CURRENT_TIMESTAMP,
    update_time TEXT DEFAULT CURRENT_TIMESTAMP
  )`,

  `CREATE TABLE IF NOT EXISTS data_analytics (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT NOT NULL,
    day_hour TEXT NOT NULL,
    follower_count INTEGER NOT NULL DEFAULT 0,
    video_count INTEGER NOT NULL DEFAULT 0,
    video_collect_count INTEGER NOT NULL DEFAULT 0,
    video_comment_count INTEGER NOT NULL DEFAULT 0,
    video_like_count INTEGER NOT NULL DEFAULT 0,
    video_play_count INTEGER NOT NULL DEFAULT 0,
    create_time TEXT DEFAULT CURRENT_TIMESTAMP,
    update_time TEXT DEFAULT CURRENT_TIMESTAMP
  )`,

  `CREATE TABLE IF NOT EXISTS plan (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT NOT NULL,
    start_time TEXT NOT NULL,
    target_username_path TEXT NOT NULL,
    follow_count INTEGER NOT NULL DEFAULT 0,
    unfollow_delay INTEGER NOT NULL DEFAULT 0,
    unfollow_count INTEGER NOT NULL DEFAULT 0,
    create_time TEXT DEFAULT CURRENT_TIMESTAMP,
    update_time TEXT DEFAULT CURRENT_TIMESTAMP
  )`,

  `CREATE TABLE IF NOT EXISTS follow_record (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    follower TEXT NOT NULL,
    followee TEXT NOT NULL,
    status INTEGER NOT NULL DEFAULT 0,
    follow_time TEXT DEFAULT '',
    unfollow_time TEXT DEFAULT ''
  )`,

  `CREATE TABLE IF NOT EXISTS feature_usage (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    usage_date TEXT NOT NULL,
    category TEXT NOT NULL,
    feature TEXT NOT NULL,
    platform TEXT NOT NULL DEFAULT '',
    count INTEGER NOT NULL DEFAULT 0,
    success_count INTEGER NOT NULL DEFAULT 0,
    fail_count INTEGER NOT NULL DEFAULT 0,
    reported_count INTEGER NOT NULL DEFAULT 0,
    reported_success INTEGER NOT NULL DEFAULT 0,
    reported_fail INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(usage_date, category, feature, platform)
  )`,

  `CREATE TABLE IF NOT EXISTS task_failure (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    fail_date TEXT NOT NULL,
    platform TEXT NOT NULL DEFAULT '',
    script TEXT NOT NULL,
    error_kind TEXT NOT NULL DEFAULT 'other',
    fingerprint TEXT NOT NULL,
    target_version TEXT NOT NULL DEFAULT '',
    lang TEXT NOT NULL DEFAULT '',
    device_model TEXT NOT NULL DEFAULT '',
    android_version TEXT NOT NULL DEFAULT '',
    sample TEXT NOT NULL DEFAULT '',
    count INTEGER NOT NULL DEFAULT 0,
    retry_count INTEGER NOT NULL DEFAULT 0,
    reported_count INTEGER NOT NULL DEFAULT 0,
    reported_retry INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
  )`,

  `CREATE TABLE IF NOT EXISTS failure_sample (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    sample_id TEXT NOT NULL UNIQUE,
    fail_date TEXT NOT NULL,
    fingerprint TEXT NOT NULL,
    script TEXT NOT NULL,
    error_kind TEXT NOT NULL DEFAULT 'other',
    platform TEXT NOT NULL DEFAULT '',
    target_version TEXT NOT NULL DEFAULT '',
    lang TEXT NOT NULL DEFAULT '',
    device_model TEXT NOT NULL DEFAULT '',
    android_version TEXT NOT NULL DEFAULT '',
    serial TEXT NOT NULL DEFAULT '',
    task_id INTEGER,
    dir_path TEXT NOT NULL,
    size_bytes INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 0,
    uploaded_at TEXT
  )`
];
