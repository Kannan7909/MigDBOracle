define(['ojs/ojcore', 'knockout', 'jquery','appController','ojs/ojarraydataprovider', 'ojs/ojknockout',    
    "ojs/ojbutton", "ojs/ojmenu", "ojs/ojoption", "ojs/ojpopup", "ojs/ojformlayout",
    "ojs/ojselectsingle", "ojs/ojinputtext",  "ojs/ojinputnumber", 'ojs/ojvalidationgroup', "ojs/ojprogress-circle",
    "ojs/ojtable",  "ojs/ojcheckboxset", "ojs/ojmessages",  "ojs/ojchart", "ojs/ojaccordion"
    ],
    function (oj, ko, $,app, ArrayDataProvider) {
        class ComparePairMntrModel {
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

                self.selectedErrorMessage = ko.observable("");
                self.selectedComparePair = ko.observable("");

                self.showFailureDialog = function (rowData) {
                    self.selectedComparePair(rowData.name);
                    self.selectedErrorMessage(rowData.errorMessage || "No error details available");
                    document.getElementById("failureDialog").open();
                };

                self.closeFailureDialog = function () {
                    document.getElementById("failureDialog").close();
                };
                
                self.getComparePairStatistics = (jobId)=>{
                    const busyContext = oj.Context.getPageContext().getBusyContext();
                    busyContext.whenReady().then(() => {
                        let popup = document.getElementById('popup2');
                        if (popup) popup.open();
                        const fetchComparePairStatistics = (token, retry = false) => {
                            return $.ajax({
                                url: self.DepName() + "/getVeridataComparePairStatistics",
                                type: 'POST',
                                data: JSON.stringify({ token: token }),
                                contentType: 'application/json', 
                                dataType: 'json',
                                timeout: sessionStorage.getItem("timeInetrval"),
                                context: self
                            })
                            .then(function (response) {  
                                let data = Array.isArray(response) ? response : [response]; 
                                if (jobId) {
                                    data = data
                                        .filter(item => item.jobId === jobId) 
                                        .sort((a, b) => a.jobId - b.jobId);
                                }
                                self.comparePairStatistics(data)
                                const counts = data.reduce(
                                    (acc, item) => {
                                        switch (item.status) {
                                            case 'INSYNC':
                                                acc.insync++;
                                                break;
                                            case 'FAILED':
                                                acc.failed++;
                                                break;
                                            case 'OUTOFSYNC':
                                                acc.outofsync++;
                                                break;
                                            case 'CANCELLED':
                                                acc.cancelled++;
                                                break;
                                        }
                                        return acc;
                                    },
                                    { insync: 0, failed: 0, outofsync: 0, cancelled: 0 }
                                );
                                const pieData = [
                                    {
                                        id: 0,
                                        series: 'In Sync',
                                        group: 'Compare Status',
                                        value: counts.insync
                                    },
                                    {
                                        id: 1,
                                        series: 'Failed',
                                        group: 'Compare Status',
                                        value: counts.failed
                                    },
                                    {
                                        id: 2,
                                        series: 'Out of Sync',
                                        group: 'Compare Status',
                                        value: counts.outofsync
                                    },
                                    {
                                        id: 3,
                                        series: 'Cancelled',
                                        group: 'Compare Status',
                                        value: counts.cancelled
                                    }
                                ]
                                self.comparePairStatisticsCount(pieData);
                                if (popup) popup.close();
                            })
                            .catch(function (err) {
                                console.error("❌ Error in flow:", err);
                                if (err.status === 401 && !retry) {
                                    console.warn("⚠️ Token expired. Regenerating token and retrying...");
                                    self.token(null);
                                    return self.initToken()
                                        .then(newToken => fetchComparePairStatistics(newToken, true))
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
                            .then(token => fetchComparePairStatistics(token))
                            .catch(err => {
                                console.error("❌ Failed to initialize token:", err);
                            });
                    })
                }

                self.comparePairStatistics = ko.observableArray([]);
                self.comparePairStatisticsCount = ko.observableArray([]);
                self.comparePairStatisticsDP = new ArrayDataProvider(self.comparePairStatistics, {
                    keyAttributes: 'comparePairId'
                });
                self.comparePairStatisticsCountDP = new ArrayDataProvider(self.comparePairStatisticsCount, {
                    keyAttributes: 'id'
                });
                self.pieCenterLabelStyle = {
                    fontSize: '20px',
                    color: '#999999'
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
                                const list = (Array.isArray(data) ? data : [data]).map(j => ({
                                    label: j.jobName,
                                    value: j.jobId
                                }));                                
                                self.jobStatistics(list)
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

                self.jobId = ko.observable();
                self.jobChangeAction = e => {
                    self.jobId(e.detail.value);
                    self.getComparePairStatistics(e.detail.value);
                };

                self.jobStatistics = ko.observableArray([]);
                self.jobStatisticsDataProvider = new ArrayDataProvider(self.jobStatistics, {
                    keyAttributes: 'jobId'
                });

                
                self.connected = function () { 
                    if (sessionStorage.getItem("userName")==null) {
                        oj.Router.rootInstance.go('signin');
                    }
                    else{
                        app.onAppSuccess();    
                        self.getComparePairStatistics();
                        self.getJobStatistics();
                    }
                };
            }
        }
        return ComparePairMntrModel;
    }
);
