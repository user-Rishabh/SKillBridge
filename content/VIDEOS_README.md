# Adding Videos to SkillBridge

Edit `content/videos.json` to add curated YouTube videos for any topic.

Each entry in the JSON array must follow this exact shape:

```json
[
  {
    "id": "sql-joins-v1",
    "topic_id": "sql-joins",
    "title": "SQL Joins Explained Clearly",
    "channel": "Channel Name",
    "youtube_id": "YOUR_11_CHAR_YOUTUBE_ID"
  }
]
```

## Field Rules
- `id`: Unique string id for the video entry (e.g. `"sql-joins-v1"`).
- `topic_id`: Must match an exact topic `id` from `scripts/topics_config.js` (for example `"sql-joins"`, `"sql-window-functions"`, `"dsa-arrays-two-pointers"`).
- `title`: Display title shown in the video list and note exports.
- `channel`: Creator or channel name.
- `youtube_id`: The 11-character YouTube video ID from `https://www.youtube.com/watch?v=<youtube_id>`.
