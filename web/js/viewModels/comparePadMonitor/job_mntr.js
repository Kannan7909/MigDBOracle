define(['ojs/ojcore', 'knockout', 'jquery','appController','ojs/ojarraydataprovider', 'ojs/ojknockout',    
    "ojs/ojbutton", "ojs/ojmenu", "ojs/ojoption", "ojs/ojpopup", "ojs/ojformlayout",
    "ojs/ojselectsingle", "ojs/ojinputtext",  "ojs/ojinputnumber", 'ojs/ojvalidationgroup', "ojs/ojprogress-circle",
    "ojs/ojtable",  "ojs/ojcheckboxset", "ojs/ojmessages"
    ],
    function (oj, ko, $,app, ArrayDataProvider) {
        class JobStaticsMonitor {
            constructor(args) {
                var self = this;
                self.DepName = args.DepName;

                self.token = ko.observable();

                self.currentCancelBehaviorOpt = ko.observable('icon');

                self.verifyAgentProgressValue = ko.observable(0);
                self.verifyDatabaseProgressValue = ko.observable(0)

                self.eatNonNumbers = (event) => {
                    let charCode = event.which ? event.which : event.keyCode;
                    let char = String.fromCharCode(charCode);
                    let replacedValue = char.replace(/[^0-9]/g, '');
                    if (char !== replacedValue) {
                        event.preventDefault();
                    }
                };

                self.dbnamesArray =  ko.observableArray([
                    { id: 1, label: 'ORACLE', value: 'ORACLE'},
                ]);

                self.dbTypesDp = new ArrayDataProvider(self.dbnamesArray, {
                    keyAttributes: 'value'
                });

                self.getVeridataToken = ()=>{
                    return $.ajax({
                        url: self.DepName() + "/getVeridataToken",
                        type: 'GET',
                        timeout: sessionStorage.getItem("timeInetrval"),
                        context: self,
                        error: function (xhr, textStatus, errorThrown) {
                            if (textStatus === 'timeout' || textStatus === 'error') {
                                console.error("❌ Token request failed:", textStatus, errorThrown);
                            }
                        }
                    });
                }

                self.initToken = () => {
                    if (self.token()) {
                        return Promise.resolve(self.token());
                    }

                    return self.getVeridataToken().then(function (data) {
                        const token = data.token || data;
                        self.token(token); 
                        return token;
                    })
                    .catch(function (err) {
                        console.error("❌ Failed to get token:", err);
                        return Promise.reject(err);
                    });
                };
                
                self.messages = ko.observableArray([]);
                self.messagesDataprovider = new ArrayDataProvider(self.messages, {
                   keyAttributes: 'id'
                });

                self.formatDateTime = function (isoDate) {
                    if (!isoDate) return '-';

                    const d = new Date(isoDate);

                    const day   = String(d.getDate()).padStart(2, "0");
                    const month = String(d.getMonth() + 1).padStart(2, "0");
                    const year  = d.getFullYear();

                    let hour = d.getHours();
                    const min = String(d.getMinutes()).padStart(2, "0");

                    const ampm = hour >= 12 ? "PM" : "AM";
                    hour = hour % 12 || 12; // convert 0 → 12
                    hour = String(hour).padStart(2, "0");

                    return `${day}/${month}/${year} ${hour}:${min} ${ampm}`;
                };

                self.calculateDuration = function (startTime, endTime) {
                    if (!startTime || !endTime) return '-';

                    const start = new Date(startTime);
                    const end   = new Date(endTime);

                    const diffMs = end - start; 
                    if (diffMs <= 0) return '0s';

                    const totalSeconds = Math.floor(diffMs / 1000);
                    const hours   = Math.floor(totalSeconds / 3600);
                    const minutes = Math.floor((totalSeconds % 3600) / 60);
                    const seconds = totalSeconds % 60;

                    if (hours > 0) return `${hours}h ${minutes}m`;
                    if (minutes > 0) return `${minutes}m ${seconds}s`;
                    return `${seconds}s`;
                };

                
                self.getJobStatistics = ()=>{
                    const busyContext = oj.Context.getPageContext().getBusyContext();
                    busyContext.whenReady().then(() => {
                        let popup = document.getElementById('popup2');
                        if (popup) popup.open();
                        const fetchJobStatistics = (token, retry = false) => {
                            return $.ajax({
                                url: self.DepName() + "/getVeridataJobStatistics",
                                type: 'POST',
                                data: JSON.stringify({ token: token }),
                                contentType: 'application/json', 
                                dataType: 'json',
                                timeout: sessionStorage.getItem("timeInetrval"),
                                context: self
                            })
                            .then(function (response) {
                                const data = Array.isArray(response) ? response : [response];   
                                data.forEach(item => {
                                    item.startTimeFormatted = self.formatDateTime(item.startTime);
                                    item.endTimeFormatted   = self.formatDateTime(item.endTime);
                                    item.runDurationCalculated = self.calculateDuration(item.startTime, item.endTime);
                                });                                                               
                                self.jobStatistics(data)
                                if (popup) popup.close();
                            })
                            .catch(function (err) {
                                console.error("❌ Error in flow:", err);
                                if (err.status === 401 && !retry) {
                                    console.warn("⚠️ Token expired. Regenerating token and retrying...");
                                    self.token(null);
                                    return self.initToken()
                                        .then(newToken => fetchJobStatistics(newToken, true))
                                        .catch(tokenErr => {
                                            console.error("❌ Failed to refresh token:", tokenErr);
                                        });
                                } else {
                                    console.error("❌ Request failed permanently:", err);
                                }
                                if (popup) popup.close();
                            });
                        }
                        self.initToken()
                            .then(token => fetchJobStatistics(token))
                            .catch(err => {
                                console.error("❌ Failed to initialize token:", err);
                            });
                    })
                }

                self.jobStatistics = ko.observableArray([]);
                self.jobStatisticsDataProvider = new ArrayDataProvider(self.jobStatistics, {
                    keyAttributes: 'jobId'
                });

                self.actions = ko.observableArray([
                    {label: "Repair", value: "repair"}
                ])
                self.actionProvider = new ArrayDataProvider(self.actions, {
                    keyAttributes: 'value'
                });

                self.repairUser = ko.observable();
                self.repairPassword = ko.observable();
                self.rowIds = ko.observableArray();
                self.repairStatus = ko.observable();
                self.operationType = ko.observable();
                self.cpId = ko.observable();
                self.runId = ko.observable();
                self.repairValid = ko.observable();

                self.openRepair = ()=>{
                    let popup = document.getElementById('popup1');
                    popup.open();
                }

                self.closeRepair = ()=>{
                    let popup = document.getElementById('popup1');
                    popup.close();
                }
                
                self.currentCancelBehaviorOpt = ko.observable('icon');

                self.repair = ()=>{
                    const valid = self._checkValidationGroup();
                    if (!valid) {
                        console.error("❌ Validation failed");
                        return;
                    }

                    self.closeRepair();

                    let popup = document.getElementById('popup2');
                    if (popup) popup.open();

                    const postRepair = (token, retry = false) => {
                        console.log(self.runId());
                        
                        return $.ajax({
                            url: self.DepName() + "/veridataJobRepair",
                            type: "POST",
                            data: JSON.stringify({
                                repairUser: self.repairUser(),
                                repairPassword: self.repairPassword(),
                                repairStatus: self.repairStatus(),
                                operationType: self.operationType(),
                                cpId: self.cpId(),
                                rowIds: self.rowIds(),
                                runId: self.runId(),
                                token: token,
                            }),
                            contentType: "application/json",
                            dataType: "json",
                            timeout: sessionStorage.getItem("timeInetrval")
                        })
                        .then(response => {
                            if(response.runId){
                                self.messages.push({
                                    severity: "confirmation",
                                    summary: "Job Repaired",
                                    autoTimeout: 6000
                                });
                            }
                        })
                        .catch(err => {
                            console.error("❌ Failed to repair", err);
                            if (err.status === 401 && !retry) {
                                self.token(null);
                                return self.initToken()
                                    .then(newToken => postRepair(newToken, true));
                            }
                            if (popup) popup.close();
                        });
                    };
                    self.initToken()
                        .then(token => postRepair(token))
                        .catch(err => {
                            console.error("❌ Failed to initialize token:", err);
                            if (popup) popup.close();
                        });
                }

                self.jobActionValue = ko.observable(null);
                self.jobAction = (event, rowData)=>{
                    console.log(rowData);
                    let jobId = rowData.jobId;
                    self.getAllOutOfSyncRunDetails(jobId)                                     
                }

                self.getComparePairStatistics = (jobId) => {
                    const popup = document.getElementById('popup2');
                    if (popup) popup.open();
                    const fetchComparePairStatistics = (token, retry = false) => {
                        return $.ajax({
                            url: self.DepName() + "/getVeridataComparePairStatistics",
                            type: "POST",
                            contentType: "application/json",
                            dataType: "json",
                            timeout: sessionStorage.getItem("timeInetrval"),
                            data: JSON.stringify({ token }),
                            context: self
                        })
                        .then(response => {
                            let data = Array.isArray(response) ? response : [response];

                            data = data.filter(item =>
                                item.status === "OUTOFSYNC" &&
                                (!jobId || item.jobId === jobId)
                            );

                            data.sort((a, b) => a.jobId - b.jobId);
                            return data;
                        })
                        .catch(err => {
                            if (err.status === 401 && !retry) {
                                self.token(null);
                                return self.initToken()
                                    .then(newToken => fetchComparePairStatistics(newToken, true));
                            }
                            throw err;
                        })
                        .always(() => {  
                            if (popup) popup.close();
                        });
                    };

                    return self.initToken().then(token => fetchComparePairStatistics(token));
                
                };

                self.getAllOutOfSyncRunDetails = (jobId) => {
                    let popup = document.getElementById('popup2');
                    if (popup) popup.open();

                    self.getComparePairStatistics(jobId)
                        .then(outOfSyncRuns => {
                            const runIds = outOfSyncRuns
                                .map(r => r.runId)
                                .filter(Boolean);
                            
                            return self.initToken().then(token => {
                                const requests = runIds.map(runId => {
                                    const formattedRunId = runId.asString.includes('/')
                                        ? runId.asString.replaceAll('/', ',')
                                        : runId.asString;
                                    return $.ajax({
                                        url: self.DepName() + '/getVeridataOutOfSyncData',
                                        type: "POST",
                                        contentType: "application/json",
                                        data: JSON.stringify({ token, runId: formattedRunId })
                                    });
                                });

                                return Promise.all(requests).then(results => ({
                                    outOfSyncRuns,
                                    results,
                                    runIds
                                }));
                            });
                        })
                        .then(({ outOfSyncRuns, results, runIds }) => {
                            const allRows = results.flatMap(r =>
                                Array.isArray(r) ? r : [r]
                            );
                            const oosRows = allRows[0].rowsData.filter(r => r.repairStatus === "OOS");
                            self.rowIds(oosRows.map(r => r.rowId));
                            self.repairStatus(oosRows.map(r => r.repairStatus)[0]);
                            self.operationType(oosRows.map(r => r.operation)[0])
                            const comparePairIds = outOfSyncRuns
                                .map(r => r.comparePairId)
                                .filter(Boolean); 
                            self.cpId(comparePairIds[0]);
                            const formattedRunId = runIds
                                .map(r => r?.asString)
                                .find(Boolean) 
                                ?.replaceAll('/', ',');              
                            self.runId(formattedRunId)
                            
                            self.allOutOfSyncDetails = allRows;
                            self.openRepair();
                        })
                        .catch(err => {
                            console.error("❌ Failed to fetch OOS run details:", err);
                        })
                        .finally(() => {
                            if (popup) popup.close();
                        });
                };

                self._checkValidationGroup = () => {
                    const repairValidator = document.getElementById('repairValidator');
                    if (repairValidator.valid === 'valid') {
                        return true;
                    }
                    else {
                        repairValidator.showMessages();
                        repairValidator.focusOn('@firstInvalidShown');
                        return false;
                    }
                }

                self.connected = function () { 
                    if (sessionStorage.getItem("userName")==null) {
                        oj.Router.rootInstance.go('signin');
                    }
                    else{
                        app.onAppSuccess();    
                        self.getJobStatistics();
                    }
                };
            }
        }
        return JobStaticsMonitor;
    }
);
