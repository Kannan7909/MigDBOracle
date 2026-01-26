define(['ojs/ojcore', 'knockout', 'jquery', 'appController', 'ojs/ojarraydataprovider', 'ojs/ojknockout',
        'ojs/ojbutton', 'ojs/ojmenu', 'ojs/ojoption', 'ojs/ojpopup', 'ojs/ojformlayout', 'ojs/ojselectsingle',
        'ojs/ojinputtext', 'ojs/ojinputnumber', 'ojs/ojvalidationgroup', 'ojs/ojprogress-circle', 'ojs/ojtable',
        'ojs/ojcheckboxset', 'ojs/ojmessages',  "ojs/ojaccordion"], 
    function (oj, ko, $, app, ArrayDataProvider) {
        class RunMntrModel {
            constructor(args) {
            const self = this;

            self.DepName = args.DepName;
            self.token = ko.observable(null);
            self.isInitialized = ko.observable(true);

            self.getVeridataToken = () => {
                return $.ajax({
                url: self.DepName() + "/getVeridataToken",
                type: "GET",
                timeout: sessionStorage.getItem("timeInetrval")
                });
            };

            self.initToken = () => {
                if (self.token()) {
                return Promise.resolve(self.token());
                }
                return self.getVeridataToken().then(res => {
                const token = res.token || res;
                self.token(token);
                return token;
                });
            };

            self.functionName = ko.observable("out-of-syncData");
            self.jobId = ko.observable(null);
            self.comparePairId = ko.observable(null);

            self.showJobs = ko.observable(false);
            self.showComparePairs = ko.observable(true);

            self.functions = ko.observableArray([
                { label: "Out of Sync Data", value: "out-of-syncData" },
                { label: "Repair Details", value: "repair-details" },
                { label: "Comparison Report", value: "comparison-report" },
                { label: "Repair Report", value: "repair-report" }
            ]);
            self.functionsDp = new ArrayDataProvider(self.functions, { keyAttributes: "value" });

            self.jobs = ko.observableArray([]);
            self.jobsDp = new ArrayDataProvider(self.jobs, { keyAttributes: "value" });

            self.getJobs = () => {
                let popup = document.getElementById('popup2');
                if (popup) popup.open();
                self.initToken().then(token => {
                return $.ajax({
                    url: self.DepName() + "/getVeridataJobStatistics",
                    type: "POST",
                    contentType: "application/json",
                    data: JSON.stringify({ token })
                });
                }).then(data => {
                const list = (Array.isArray(data) ? data : [data]).map(j => ({
                    label: j.jobName,
                    value: j.runId.asString
                }));
                self.jobs(list);
                if (popup) popup.close();
                }).catch(err => {
                    console.error(err)
                    if (popup) popup.close();
                });
            };

            self.comparePairs = ko.observableArray([]);
            self.comparePairsDp = new ArrayDataProvider(self.comparePairs, { keyAttributes: "value" });

            self.getComparePairs = () => {
                const busyContext = oj.Context.getPageContext().getBusyContext();
                busyContext.whenReady().then(() => {
                    let popup = document.getElementById('popup2');
                    if (popup) popup.open();
                    self.initToken().then(token => {
                    return $.ajax({
                        url: self.DepName() + "/getVeridataComparePairStatistics",
                        type: "POST",
                        contentType: "application/json",
                        data: JSON.stringify({ token })
                    });
                    }).then(data => {
                    const list = (Array.isArray(data) ? data : [data]).map(cp => ({
                        label: `${cp.jobName}-${cp.name}`,
                        value: cp.runId.asString
                    }));
                        self.comparePairs(list);
                        if (popup) popup.close();
                    }).catch(err => {
                        console.error(err)
                        if (popup) popup.close();
                    });
                })
            };

            self.isOosVisible = ko.observable(true);
            self.isRepairDetailsVisible = ko.observable(false);
            self.isComparisonReportVisible = ko.observable(false);
            self.isRepairReportVisible = ko.observable(false);

            self.oosData = ko.observableArray([]);
            self.repairDetailsData = ko.observableArray([]);
            self.comparisonReportData = ko.observableArray([]);
            self.repairReportData = ko.observableArray([]);

            self.oosDp = new ArrayDataProvider(self.oosData, { keyAttributes: "id" });
            self.repairDetailsDp = new ArrayDataProvider(self.repairDetailsData, { keyAttributes: "comparePairId" });
            // self.comparisonReportDp = new ArrayDataProvider(self.comparisonReportData, { keyAttributes: "groupName" });
            self.repairReportDp = new ArrayDataProvider(self.repairReportData, { keyAttributes: "groupName" });

            self.prepareOosData = function (apiResponse) {
                const result = [];

                (Array.isArray(apiResponse) ? apiResponse : [apiResponse])
                    .forEach(item => {
                        (item.rowsData || []).forEach(row => {
                            (row.rowData || []).forEach(col => {
                                result.push({
                                    rowId: row.rowId,
                                    operation: row.operation,
                                    repairStatus: row.repairStatus,
                                    skippedRow: row.skippedRow ? "Yes" : "No",
                                    columnName: col.columnName,
                                    keyCol: col.keyCol ? "Yes" : "No",
                                    srcValue: col.srcColumnData?.value ?? "-",
                                    tgtValue: col.tgtColumnData?.value ?? "-"
                                });
                            });
                        });
                    });

                self.oosData(result);
            };
            
            self.functnChangeAction = e => {
                const func = e.detail.value;
                self.functionName(func);
                self.jobId(null);
                self.comparePairId(null);

                if (func === "out-of-syncData" || func === "repair-details") {
                    self.showComparePairs(true);
                    self.showJobs(false);
                    self.getComparePairs();
                } else {
                    self.showComparePairs(false);
                    self.showJobs(true);
                    self.getJobs();
                }
            };

            self.jobChangeAction = e => {
                self.jobId(e.detail.value);
                self.comparePairId(null);
            };

            self.comparePairChangeAction = e => {
                self.comparePairId(e.detail.value);
                self.jobId(null);
            };

            self.functionApiMap = {
                "out-of-syncData": "/getVeridataOutOfSyncData",
                "repair-details": "/getVeridataRepairedDetails",
                "comparison-report": "/getVeridataComparisonReport",
                "repair-report": "/getVeridataRepairReport"
            };

            self.getRunDetails = () => {
                let popup = document.getElementById('popup2');
                if (popup) popup.open();
                const func = self.functionName();
                let runId = (self.comparePairId() || self.jobId());
                if (runId) {
                    runId = runId.split("/").join(",");
                }
                if (!runId || !func) return;

                self.initToken().then(token => {
                    return $.ajax({
                        url: self.DepName() + self.functionApiMap[func],
                        type: "POST",
                        contentType: "application/json",
                        data: JSON.stringify({ token, runId })
                    });
                }).then(data => {
                    const rows = Array.isArray(data) ? data : [data];                    
                    if (func === "out-of-syncData"){
                        rows.forEach(item => {
                            if (Array.isArray(item.rowsData)) {
                                item.rowsData.forEach(row => {
                                    if (Array.isArray(row.rowData)) {
                                        row.rowData = row.rowData.filter(
                                            col => col.columnName !== 'GGROWHASH'
                                        );
                                    }
                                });
                            }
                        });
                        console.log(rows);
                        
                        self.prepareOosData(rows);
                        self.isOosVisible(true);
                        self.isRepairDetailsVisible(false);
                        self.isComparisonReportVisible(false);
                        self.isRepairReportVisible(false);
                    } 
                    if (func === "repair-details") {
                        self.repairDetailsData(rows);
                        self.isOosVisible(false);
                        self.isRepairDetailsVisible(true);
                        self.isComparisonReportVisible(false);
                        self.isRepairReportVisible(false);
                    }
                    if (func === "comparison-report"){
                        self.comparisonReportData(
                            rows.map((item, index) => ({
                                id: index,
                                name: item.name.split('/').pop(),
                                content: item.content
                                .replace(
                                    /oracle\s+goldengate\s+veridata\s*\n\s*\d+(\.\d+)+/gi,
                                    'Compare Pad'
                                )
                                .replace(
                                    /copyright\s*\(c\).*?all rights reserved\.?/gi,
                                    ''
                                )
                                // .replaceAll(
                                //     /oracle|goldengate|veridata/gi,
                                //     'Compare Pad'
                                // )                               
                            }))
                        );
                        
                        self.isOosVisible(false);
                        self.isRepairDetailsVisible(false);
                        self.isComparisonReportVisible(true);
                        self.isRepairReportVisible(false);
                    } 
                    if (func === "repair-report") {
                        self.repairReportData(rows);
                        self.isOosVisible(false);
                        self.isRepairDetailsVisible(false);
                        self.isComparisonReportVisible(false);
                        self.isRepairReportVisible(true);
                    }
                    if (popup) popup.close();
                }).catch(err =>{
                    console.error(err)
                    if (popup) popup.close();
                });
            };

            ko.computed(() => {
                if ((self.jobId() || self.comparePairId()) && self.functionName()) {
                    self.getRunDetails();
                }
                const func = self.functionName()
                switch (func) {
                    case "out-of-syncData":
                        self.isOosVisible(true);
                        self.isRepairDetailsVisible(false);
                        self.isComparisonReportVisible(false);
                        self.isRepairReportVisible(false);
                        break;

                    case "repair-details":
                        self.isOosVisible(false);
                        self.isRepairDetailsVisible(true);
                        self.isComparisonReportVisible(false);
                        self.isRepairReportVisible(false);
                        break;

                    case "comparison-report":
                        self.isOosVisible(false);
                        self.isRepairDetailsVisible(false);
                        self.isComparisonReportVisible(true);
                        self.isRepairReportVisible(false);
                        break;

                    case "repair-report":
                        self.isOosVisible(false);
                        self.isRepairDetailsVisible(false);
                        self.isComparisonReportVisible(false);
                        self.isRepairReportVisible(true);
                        break;
                }
            }).extend({ rateLimit: 300 });

            self.connected = () => {
                if (!sessionStorage.getItem("userName")) {
                    oj.Router.rootInstance.go("signin");
                } else {
                    app.onAppSuccess();
                    self.getComparePairs();
                }
            };
        }
    }

    return RunMntrModel;
});
