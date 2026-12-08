package handler

import (
	"encoding/json"
	"fmt"
	"github.com/gin-gonic/gin"
	"gls_fik/backend/internal/curriculum"
	"gls_fik/backend/internal/model"
	"gls_fik/backend/internal/seed"
	"gorm.io/gorm"
	"testing"
)

func TestWordChecklistTrackerAndReportUseServerWeights(t *testing.T) {
	db := integrationDB(t)
	seed.SeedData(db)
	_, user := account(t, db, "assessor", "user")
	_, other := account(t, db, "other-assessor", "user")
	_, admin := account(t, db, "admin-assessor", "admin")
	router := testRouter()
	trackerResponse := request(t, router, "GET", "/api/videos/vid-fx-1/tracker", user, nil)
	assertStatus(t, trackerResponse, 200)
	tracker := decode[PersonalTrackerResponse](t, trackerResponse)
	if len(tracker.Items) != 6 || tracker.Items[0].Points == nil || *tracker.Items[0].Points != 1 || *tracker.Items[1].Points != 2 {
		t.Fatal("tracker weights differ from Word")
	}
	payload := gin.H{"athleteName": "Atlet uji", "club": "Klub uji", "region": "Daerah uji", "items": []gin.H{{"id": tracker.Items[0].ID, "status": "understood", "points": 10}, {"id": tracker.Items[1].ID, "status": "understood", "points": 10}}}
	created := request(t, router, "POST", "/api/videos/vid-fx-1/reports", user, payload)
	assertStatus(t, created, 201)
	report := decode[AthleteReportResponse](t, created)
	if report.EarnedPoints != 3 || report.TotalPoints != 10 || report.Percentage != 30 || report.TotalCount != 6 || report.MasteredCount != 2 || report.ScoringVersion != curriculum.Version() {
		t.Fatalf("server accepted client weights or wrong summary: %+v", report)
	}
	assertStatus(t, request(t, router, "PUT", "/api/reports/"+report.ID, other, payload), 403)
	payload["items"] = []gin.H{{"id": tracker.Items[0].ID, "status": "pending"}, {"id": tracker.Items[1].ID, "status": "understood"}}
	changed := request(t, router, "PUT", "/api/reports/"+report.ID, user, payload)
	assertStatus(t, changed, 200)
	edited := decode[AthleteReportResponse](t, changed)
	if edited.EarnedPoints != 2 || edited.Percentage != 20 || *edited.Items[0].Points != 1 {
		t.Fatal("report edit discarded canonical weights")
	}
	recap := request(t, router, "GET", "/api/admin/reports", admin, nil)
	assertStatus(t, recap, 200)
	reports := decode[[]AthleteReportResponse](t, recap)
	if len(reports) != 1 || reports[0].EarnedPoints != 2 {
		t.Fatal("admin recap does not use stored weights")
	}
	assertStatus(t, request(t, router, "PUT", "/api/videos/vid-fx-1/tracker/items/"+tracker.Items[0].ID, user, gin.H{"status": "understood"}), 200)
	personal := decode[PersonalTrackerResponse](t, request(t, router, "GET", "/api/videos/vid-fx-1/tracker", user, nil))
	if personal.Percentage != 10 {
		t.Fatal("personal tracker still computes equal item percentages")
	}
}

func TestExistingChecklistsAndReportsRecalculateWithWordWithoutLosingSnapshot(t *testing.T) {
	db := integrationDB(t)
	db.Create(&model.Category{ID: "cat-fx", Name: "Floor"})
	db.Create(&model.Video{ID: "legacy-fx", CategoryID: "cat-fx", Level: "Level 1", Title: "Judul admin", Execution: "Execution admin", ChecklistInitialized: true, ChecklistItems: []model.VideoChecklistItem{{ID: "start", Name: "Starting Position"}, {ID: "balance", Name: "Single Leg Balance – tahan 2 detik"}, {ID: "roll", Name: "Forward Roll"}}})
	db.Create(&model.PersonalVideoProgress{UserID: "owner", VideoID: "legacy-fx", ItemID: "balance", Status: "understood", Note: "catatan progres"})
	old := model.AthleteReport{ID: "legacy-report", UserID: "owner", VideoID: "legacy-fx", CategoryID: "cat-fx", AthleteName: "Atlet lama", Club: "Klub lama", Region: "Daerah lama", Percentage: 66.67, TotalCount: 3, MasteredCount: 2, Items: []model.AthleteReportItem{{ItemID: "start", Name: "Starting Position", Status: "pending"}, {ItemID: "balance", Name: "Single Leg Balance – tahan 2 detik", Status: "understood", Note: "catatan lama"}, {ItemID: "roll", Name: "Forward Roll", Status: "understood"}}}
	if err := db.Create(&old).Error; err != nil {
		t.Fatal(err)
	}
	seed.SeedData(db)
	var video model.Video
	db.Preload("ChecklistItems").First(&video, "id = ?", "legacy-fx")
	if len(video.ChecklistItems) != 6 || video.Title != "Judul admin" || video.Execution != "Execution admin" {
		t.Fatal("migration lost metadata or Word checklist")
	}
	var existing model.AthleteReport
	db.Preload("Items", func(db *gorm.DB) *gorm.DB { return db.Order("athlete_report_items.order ASC") }).First(&existing, "id = ?", old.ID)
	if existing.Percentage != 30 || existing.TotalCount != 6 || existing.MasteredCount != 2 || existing.ScoringVersion != curriculum.Version() || existing.PreviousScoring == "" {
		t.Fatalf("old report not correctly regraded: %+v", existing)
	}
	var backup model.AthleteReport
	if err := json.Unmarshal([]byte(existing.PreviousScoring), &backup); err != nil || backup.Percentage != 66.67 || len(backup.Items) != 3 {
		t.Fatal("original report snapshot missing")
	}
	if existing.Items[0].ItemID != "balance" || existing.Items[0].Note != "catatan lama" {
		t.Fatal("report note or matching identity lost")
	}
	var progress model.PersonalVideoProgress
	db.Where("video_id = ? AND item_id = ?", "legacy-fx", "balance").First(&progress)
	if progress.Note != "catatan progres" {
		t.Fatal("migration lost personal progress notes")
	}
	snapshot := existing.PreviousScoring
	seed.SeedData(db)
	db.First(&existing, "id = ?", old.ID)
	if existing.PreviousScoring != snapshot || existing.Percentage != 30 {
		t.Fatal("migration not idempotent")
	}
}

func TestEveryPersistedWordLevelCanBeAssessedWithItsOwnWeights(t *testing.T) {
	db := integrationDB(t)
	seed.SeedData(db)
	_, token := account(t, db, "all-levels", "user")
	router := testRouter()
	count := 0
	for _, category := range []string{"fx", "ph", "sr", "vt", "pb", "hb"} {
		for level := 1; level <= 3; level++ {
			id := fmt.Sprintf("vid-%s-%d", category, level)
			response := request(t, router, "GET", "/api/videos/"+id+"/tracker", token, nil)
			assertStatus(t, response, 200)
			tracker := decode[PersonalTrackerResponse](t, response)
			expected, known := curriculum.Definitions(model.Video{CategoryID: "cat-" + category, Level: fmt.Sprintf("Level %d", level)}, nil)
			if !known || len(tracker.Items) != len(expected) {
				t.Fatalf("%s checklist differs from Word", id)
			}
			for i, item := range tracker.Items {
				if item.Name != expected[i].Name || item.Points == nil || *item.Points != *expected[i].Points {
					t.Fatalf("%s item %d differs from Word", id, i)
				}
			}
			created := request(t, router, "POST", "/api/videos/"+id+"/reports", token, gin.H{"athleteName": "Uji semua level", "club": "Klub", "region": "Daerah", "items": []gin.H{{"id": tracker.Items[0].ID, "status": "understood"}}})
			assertStatus(t, created, 201)
			report := decode[AthleteReportResponse](t, created)
			if report.TotalPoints != 10 || report.EarnedPoints != *expected[0].Points || report.Percentage != *expected[0].Points*10 {
				t.Fatalf("%s report score differs from Word", id)
			}
			count += len(tracker.Items)
		}
	}
	if count != 80 {
		t.Fatalf("persisted %d items, expected 80", count)
	}
}
